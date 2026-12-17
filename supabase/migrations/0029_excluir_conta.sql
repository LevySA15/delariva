-- Excluir a própria conta (Play Store e LGPD): anonimização + fim do acesso, sem apagar o financeiro da academia.
--
-- Por que NÃO é um `delete from auth.users`:
--  - chat_turma_mensagens.autor_id, mural_avisos.autor_id, mensagens_diretas.autor_id e avaliacoes.professor_id
--    são NOT NULL sem `on delete`: apagar o usuário FALHA para quem tem mensagens;
--  - mensalidades.aluno_id é `on delete cascade`: apagar o usuário apagaria o financeiro da academia, que a
--    política de privacidade diz que fica pelo prazo legal.
-- Então a linha de profiles e a de auth.users continuam existindo, sem dado pessoal e sem acesso.
--
-- O que muda:
--  1) contas_excluidas: marca quem excluiu. Tabela própria (e não coluna de profiles) porque profiles_update deixa
--     cada pessoa editar a PRÓPRIA linha: ela poderia se "marcar" como excluída e escapar da cobrança. RLS ligado,
--     nenhuma política, sem acesso para anon/authenticated: só as funções abaixo (security definer) leem e escrevem.
--  2) motivo_bloqueio_exclusao(): 'equipe' (dono/professor), 'dependentes' (responsável com aluno menor vinculado),
--     'mensalidade_aberta' (qualquer mensalidade que não está paga) ou nulo. A tela usa para explicar antes de
--     pedir a senha; excluir_minha_conta() usa para recusar de verdade.
--  3) excluir_minha_conta(): sobre auth.uid(), apaga o que é pessoal ou de comunicação, anonimiza o perfil e fecha
--     o acesso em auth.*. Mantém mensalidades (sem nome) e presencas (a chamada das aulas passadas continua inteira).
--     Chamar duas vezes não falha.
--  4) gerar_mensalidades_mensal() (0021) clonava a última mensalidade de QUALQUER perfil com histórico: uma conta
--     excluída ganharia cobrança nova todo dia 1º. Recriada com o mesmo corpo e um filtro para contas excluídas.
--     `create or replace` mantém as permissões da 0025 (só postgres e service_role).
--
-- As duas funções novas usam `search_path = public, pg_temp`: sem o pg_temp no fim, o Postgres consulta o schema
-- temporário ANTES do public, e uma pessoa logada poderia criar uma tabela temporária `mensalidades` vazia (ou
-- `profiles`) e enganar o bloqueio. Coberto pelo cenário 8 de supabase/testes/excluir-conta.test.sql.
--
-- O que NÃO muda: nenhuma tela existente, nenhuma política de RLS, o gatilho profiles_proteger_colunas (a exclusão
-- não mexe em role, desconto, dia de vencimento nem recebe_pagamento).

create table contas_excluidas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  excluida_em timestamptz not null default now()
);

alter table contas_excluidas enable row level security;
revoke all on table contas_excluidas from public, anon, authenticated;

create or replace function motivo_bloqueio_exclusao()
returns text
language plpgsql stable
security definer set search_path = public, pg_temp
as $$
declare
  v_id uuid := auth.uid();
  v_papel user_role;
begin
  if v_id is null then
    raise exception 'É preciso estar logado.' using errcode = '42501';
  end if;

  select role into v_papel from profiles where id = v_id;
  if v_papel is null then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;

  if v_papel in ('dono', 'professor') then
    return 'equipe';
  end if;

  if v_papel = 'responsavel' and exists (select 1 from responsaveis_alunos where responsavel_id = v_id) then
    return 'dependentes';
  end if;

  if exists (select 1 from mensalidades where aluno_id = v_id and status <> 'pago') then
    return 'mensalidade_aberta';
  end if;

  return null;
end;
$$;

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

  -- Perfil anonimizado (role, desconto, dia de vencimento e recebe_pagamento ficam como estão).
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
         data_entrada = null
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

  insert into contas_excluidas (user_id) values (v_id) on conflict do nothing;
end;
$$;

-- O Supabase concede execução a anon e a public por padrão em funções novas; aqui só quem está logado.
revoke all on function motivo_bloqueio_exclusao() from public, anon;
grant execute on function motivo_bloqueio_exclusao() to authenticated;
revoke all on function excluir_minha_conta() from public, anon;
grant execute on function excluir_minha_conta() to authenticated;

-- Mesmo corpo da 0021 (conferido contra o banco de produção em 15/12/2026) + o filtro de contas excluídas.
create or replace function gerar_mensalidades_mensal()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_mes_atual date := date_trunc('month', current_date)::date;
  v_aluno record;
begin
  for v_aluno in
    select distinct on (m.aluno_id)
      m.aluno_id, m.plano_id, m.valor, p.dia_vencimento
    from mensalidades m
    join profiles p on p.id = m.aluno_id
    where m.tipo = 'mensalidade' and m.mes_referencia < v_mes_atual
      and not exists (select 1 from contas_excluidas c where c.user_id = m.aluno_id)
    order by m.aluno_id, m.mes_referencia desc
  loop
    insert into mensalidades (aluno_id, plano_id, mes_referencia, valor, data_vencimento)
    values (
      v_aluno.aluno_id,
      v_aluno.plano_id,
      v_mes_atual,
      v_aluno.valor,
      make_date(extract(year from v_mes_atual)::int, extract(month from v_mes_atual)::int, v_aluno.dia_vencimento)
    )
    on conflict (aluno_id, mes_referencia) where tipo = 'mensalidade' do nothing;
  end loop;
end;
$$;
