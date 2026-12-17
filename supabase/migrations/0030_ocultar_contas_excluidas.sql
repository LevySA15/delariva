-- Conta excluída (0029) some das listas de quem administra a academia.
--
-- Achado no teste de ponta a ponta da 0029 em produção (16/12/2026): a exclusão anonimiza o perfil mas mantém
-- `role = 'aluno'`, então "Conta excluída" aparecia na contagem de alunos do painel, na lista de cobrança avulsa,
-- na de graduação, na de matrícula em turma, no chat do dono, na busca e em Configurações > Usuários.
--
-- Solução: `profiles.excluida_em`. O app filtra `excluida_em is null` nas listas; as telas que mostram o PASSADO
-- (presença das aulas já dadas, financeiro pago) continuam lendo o perfil e mostram "Conta excluída", como a
-- política de privacidade promete.
--
-- Por que uma coluna em profiles (e não só contas_excluidas): as consultas do app listam `profiles` e embutem
-- `profiles` em outras tabelas; um filtro na própria linha é simples e não depende de política de leitura.
-- A fonte da verdade continua sendo contas_excluidas (sem acesso pela API); a coluna é uma cópia protegida:
--  - quem não é dono não consegue mudar `excluida_em`, EXCETO para gravar a data que já consta em contas_excluidas
--    (só excluir_minha_conta(), security definer, escreve lá). Assim ninguém se esconde das listas/cobranças
--    marcando a si mesmo, e uma conta excluída não se "desmarca";
--  - o gatilho lê contas_excluidas com `search_path = public, pg_temp` (mesmo motivo da 0029): sem o pg_temp no fim,
--    uma tabela temporária com o mesmo nome forjaria a marca;
--  - quem escreve sem login de usuário (SQL Editor, chave de serviço, pg_cron: auth.uid() nulo) e o dono seguem livres.
--
-- Também recria excluir_minha_conta() (mesmo corpo da 0029 + gravar a marca) e faz o retroativo: contas já
-- excluídas ganham a marca com a data original.

alter table profiles add column excluida_em timestamptz;

create or replace function proteger_colunas_do_perfil()
returns trigger
language plpgsql
security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not is_dono() then
    if new.role is distinct from old.role
      or new.recebe_pagamento is distinct from old.recebe_pagamento
      or new.desconto_percentual is distinct from old.desconto_percentual
      or new.dia_vencimento is distinct from old.dia_vencimento
    then
      raise exception 'Só o dono pode alterar perfil, desconto, dia de vencimento ou recebimento de pagamento.'
        using errcode = '42501';
    end if;

    if new.excluida_em is distinct from old.excluida_em
      and not (
        old.excluida_em is null
        and new.excluida_em is not null
        and exists (
          select 1 from contas_excluidas c
           where c.user_id = new.id and c.excluida_em = new.excluida_em
        )
      )
    then
      raise exception 'A marca de conta excluída só é gravada pela exclusão de conta.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function proteger_colunas_do_perfil() from public, anon, authenticated;

create or replace function excluir_minha_conta()
returns void
language plpgsql
security definer set search_path = public, pg_temp
as $$
declare
  v_id uuid := auth.uid();
  v_motivo text := motivo_bloqueio_exclusao(); -- sem login levanta 42501 antes de qualquer coisa
begin
  if v_motivo is not null then
    -- O app lê este texto (lib/exclusao.ts: MENSAGEM_ERRO_PREFIXO); mudou aqui, mude lá.
    raise exception 'conta_nao_pode_ser_excluida:%', v_motivo using errcode = 'P0001';
  end if;

  -- Comunicação: as conversas diretas somem para as duas pontas (uma conversa é de duas pessoas).
  delete from mensagens_diretas
   where autor_id = v_id
      or conversa_id in (select id from conversas_diretas where v_id in (participante_a, participante_b));
  delete from conversas_diretas where v_id in (participante_a, participante_b);
  delete from chat_turma_mensagens where autor_id = v_id;
  delete from mural_avisos where autor_id = v_id;
  delete from chat_leituras where usuario_id = v_id;

  -- Vida na academia e preferências.
  delete from matriculas where aluno_id = v_id;
  delete from lista_espera where aluno_id = v_id;
  delete from responsaveis_alunos where aluno_id = v_id or responsavel_id = v_id;
  delete from turma_professores where professor_id = v_id;
  delete from push_tokens where user_id = v_id;

  -- Avaliações e graduações têm texto livre que pode citar a pessoa; a avaliação aponta para a graduação.
  delete from avaliacoes where aluno_id = v_id;
  delete from graduacoes where aluno_id = v_id;

  -- A exclusão é registrada ANTES de marcar o perfil: o gatilho profiles_proteger_colunas só aceita a marca de quem
  -- não é dono se a mesma data já estiver em contas_excluidas. Chamar de novo não muda a data original.
  insert into contas_excluidas (user_id) values (v_id) on conflict do nothing;

  -- Perfil anonimizado e marcado (role, desconto, dia de vencimento e recebe_pagamento ficam como estão).
  update profiles
     set full_name = 'Conta excluída',
         email = null,
         phone = null,
         avatar_url = null,
         cover_url = null,
         birth_date = null,
         bio = null,
         instagram = null,
         cidade = null,
         data_entrada = null,
         excluida_em = (select c.excluida_em from contas_excluidas c where c.user_id = v_id)
   where id = v_id;

  -- Acesso encerrado: e-mail trocado, senha invalidada, conta banida, e tudo o que guarda e-mail/telefone/sessão.
  update auth.users
     set email = 'excluida-' || v_id || '@excluida.invalid',
         encrypted_password = null,
         phone = null,
         phone_change = '',
         email_change = '',
         raw_user_meta_data = '{}'::jsonb,
         banned_until = 'infinity',
         updated_at = now()
   where id = v_id;
  delete from auth.identities where user_id = v_id;
  delete from auth.refresh_tokens where user_id = v_id::text;
  delete from auth.sessions where user_id = v_id;
  delete from auth.one_time_tokens where user_id = v_id;
  delete from auth.mfa_factors where user_id = v_id;
  delete from auth.flow_state where user_id = v_id;
end;
$$;

revoke all on function excluir_minha_conta() from public, anon;
grant execute on function excluir_minha_conta() to authenticated;

-- Retroativo: quem excluiu a conta antes desta migration ganha a marca, com a data original.
update profiles p
   set excluida_em = c.excluida_em
  from contas_excluidas c
 where c.user_id = p.id and p.excluida_em is null;
