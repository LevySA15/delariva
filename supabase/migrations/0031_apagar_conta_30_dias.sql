-- Apagar a conta deixa de ser definitivo na hora: a conta fica "apagada" por 30 dias (dá para recuperar) e só no dia 30
-- é anonimizada de vez, por uma rotina diária. Pedido do Levy em 17/12/2026.
--
-- Como era (0029/0030): excluir_minha_conta() apagava mensagens, matrículas, avaliações e graduações, anonimizava o
-- perfil e fechava o acesso, tudo na hora e sem volta.
--
-- Como fica:
--  DIA 0, excluir_minha_conta(): marca a conta como apagada (contas_excluidas + profiles.excluida_em, que já tira a
--    pessoa de todas as listas desde a 0030), desativa as matrículas ativas (guardando quais eram, para devolver),
--    tira da lista de espera, apaga o aparelho de push (sem notificação) e zera as URLs de foto (o app apaga os
--    arquivos do storage antes de chamar). Nada mais é apagado: mensagens, avaliações, graduações, presenças e
--    mensalidades ficam, e o acesso continua valendo, porque a pessoa precisa entrar para ver o aviso e recuperar.
--  RECUPERAR, recuperar_minha_conta(): até o dia 30, devolve as matrículas que estavam ativas, remove o registro de
--    exclusão e a marca do perfil. Fotos e fila de espera não voltam.
--  DIA 30, finalizar_contas_apagadas() (pg_cron diário): para cada conta apagada há 30 dias ou mais chama
--    anonimizar_conta(), que faz o que a 0029 fazia na hora (apaga o que é pessoal ou de comunicação, anonimiza o
--    perfil, fecha o acesso em auth.*) e registra contas_excluidas.anonimizada_em. Daí em diante não há volta.
--
-- Estados de contas_excluidas: sem linha = conta normal; anonimizada_em nula = apagada, recuperável até
-- excluida_em + 30 dias; anonimizada_em preenchida = definitivo. As contas excluídas antes desta migration (0029/0030)
-- já foram anonimizadas na hora: ganham anonimizada_em = excluida_em.
--
-- Cobrança: gerar_mensalidades_mensal() já ignora quem tem linha em contas_excluidas, então a conta apagada não ganha
-- mensalidade nova durante os 30 dias. Quem recupera depois de um dia 1º fica sem a mensalidade daquele mês: a
-- academia lança na mão (cobrança avulsa).
--
-- A marca profiles.excluida_em continua protegida pelo gatilho: quem não é dono só consegue gravá-la se a mesma data
-- já está em contas_excluidas e só consegue LIMPÁ-LA se não existe mais linha em contas_excluidas (a linha só some
-- dentro de recuperar_minha_conta()). contas_excluidas não tem acesso pela API.
--
-- Todas as funções usam `search_path = public, pg_temp` (pg_temp por último): sem isso uma tabela temporária com o
-- nome de uma tabela do sistema poderia enganar a função (mesmo cuidado da 0029).

alter table contas_excluidas
  add column anonimizada_em timestamptz,
  add column matriculas_ids uuid[] not null default '{}';

update contas_excluidas set anonimizada_em = excluida_em where anonimizada_em is null;

-- Quanto tempo a pessoa tem para recuperar. O app tem a mesma conta em lib/exclusao.ts (PRAZO_PARA_RECUPERAR_EM_DIAS);
-- lib/contas-excluidas.test.ts confere que os dois dizem 30.
create or replace function prazo_para_recuperar_conta()
returns interval
language sql immutable
as $$ select interval '30 days' $$;

revoke all on function prazo_para_recuperar_conta() from public, anon, authenticated;

-- O que a 0029 fazia na hora, agora para uma conta qualquer e só no dia 30. Interna: ninguém chama pela API.
create or replace function anonimizar_conta(p_id uuid)
returns void
language plpgsql
security definer set search_path = public, pg_temp
as $$
begin
  -- Comunicação: as conversas diretas somem para as duas pontas (uma conversa é de duas pessoas).
  delete from mensagens_diretas
   where autor_id = p_id
      or conversa_id in (select id from conversas_diretas where p_id in (participante_a, participante_b));
  delete from conversas_diretas where p_id in (participante_a, participante_b);
  delete from chat_turma_mensagens where autor_id = p_id;
  delete from mural_avisos where autor_id = p_id;
  delete from chat_leituras where usuario_id = p_id;

  -- Vida na academia e preferências.
  delete from matriculas where aluno_id = p_id;
  delete from lista_espera where aluno_id = p_id;
  delete from responsaveis_alunos where aluno_id = p_id or responsavel_id = p_id;
  delete from turma_professores where professor_id = p_id;
  delete from push_tokens where user_id = p_id;

  -- Avaliações e graduações têm texto livre que pode citar a pessoa; a avaliação aponta para a graduação.
  delete from avaliacoes where aluno_id = p_id;
  delete from graduacoes where aluno_id = p_id;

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
   where id = p_id;

  -- Acesso encerrado: e-mail trocado, senha invalidada, conta banida, e tudo o que guarda e-mail/telefone/sessão.
  update auth.users
     set email = 'excluida-' || p_id || '@excluida.invalid',
         encrypted_password = null,
         phone = null,
         phone_change = '',
         email_change = '',
         raw_user_meta_data = '{}'::jsonb,
         banned_until = 'infinity',
         updated_at = now()
   where id = p_id;
  delete from auth.identities where user_id = p_id;
  delete from auth.refresh_tokens where user_id = p_id::text;
  delete from auth.sessions where user_id = p_id;
  delete from auth.one_time_tokens where user_id = p_id;
  delete from auth.mfa_factors where user_id = p_id;
  delete from auth.flow_state where user_id = p_id;

  update contas_excluidas
     set anonimizada_em = now(), matriculas_ids = '{}'
   where user_id = p_id and anonimizada_em is null;
end;
$$;

revoke all on function anonimizar_conta(uuid) from public, anon, authenticated;

-- A rotina diária: anonimiza quem está apagado há 30 dias ou mais e devolve quantas contas processou.
create or replace function finalizar_contas_apagadas()
returns integer
language plpgsql
security definer set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in
    select user_id from contas_excluidas
     where anonimizada_em is null and excluida_em + prazo_para_recuperar_conta() <= now()
  loop
    perform anonimizar_conta(v_id);
    v_total := v_total + 1;
  end loop;
  return v_total;
end;
$$;

revoke all on function finalizar_contas_apagadas() from public, anon, authenticated;

-- 03h30 em Brasília (06h30 UTC).
select cron.schedule('apagar-contas-vencidas', '30 6 * * *', $$select finalizar_contas_apagadas()$$);

-- Dia 0. Mesmo contrato da 0029/0030 (mesmos bloqueios, mesmo texto de erro), mas reversível.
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

  -- Já apagada (duplo clique, ou a pessoa voltou à tela): nada a fazer. Importante: uma segunda passada veria todas as
  -- matrículas inativas e esvaziaria a lista de matrículas a devolver.
  if exists (select 1 from contas_excluidas where user_id = v_id) then
    return;
  end if;

  -- A exclusão é registrada ANTES de marcar o perfil: o gatilho profiles_proteger_colunas só aceita a marca de quem
  -- não é dono se a mesma data já estiver em contas_excluidas.
  insert into contas_excluidas (user_id, matriculas_ids)
  values (v_id, array(select id from matriculas where aluno_id = v_id and ativo));

  update matriculas set ativo = false where aluno_id = v_id and ativo;
  delete from lista_espera where aluno_id = v_id;
  delete from push_tokens where user_id = v_id;

  update profiles
     set avatar_url = null,
         cover_url = null,
         excluida_em = (select c.excluida_em from contas_excluidas c where c.user_id = v_id)
   where id = v_id;
end;
$$;

revoke all on function excluir_minha_conta() from public, anon;
grant execute on function excluir_minha_conta() to authenticated;

-- Recuperar: só quem está apagado, dentro do prazo e ainda não anonimizado.
create or replace function recuperar_minha_conta()
returns void
language plpgsql
security definer set search_path = public, pg_temp
as $$
declare
  v_id uuid := auth.uid();
  v_conta contas_excluidas;
begin
  if v_id is null then
    raise exception 'É preciso estar logado.' using errcode = '42501';
  end if;

  select * into v_conta from contas_excluidas where user_id = v_id for update;
  if not found
    or v_conta.anonimizada_em is not null
    or v_conta.excluida_em + prazo_para_recuperar_conta() <= now()
  then
    -- O app lê este texto (lib/exclusao.ts: ERRO_NAO_RECUPERAVEL); mudou aqui, mude lá.
    raise exception 'conta_nao_recuperavel' using errcode = 'P0001';
  end if;

  update matriculas set ativo = true where aluno_id = v_id and id = any (v_conta.matriculas_ids);

  -- O registro sai ANTES da marca do perfil: o gatilho só aceita limpar a marca quando não há mais linha aqui.
  delete from contas_excluidas where user_id = v_id;
  update profiles set excluida_em = null where id = v_id;
end;
$$;

revoke all on function recuperar_minha_conta() from public, anon;
grant execute on function recuperar_minha_conta() to authenticated;

-- Gatilho: além de gravar a marca (0030), quem não é dono pode LIMPAR a marca quando a linha de contas_excluidas já
-- não existe (só recuperar_minha_conta() apaga essa linha). Fora isso, tudo como na 0030.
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
        (
          old.excluida_em is null
          and new.excluida_em is not null
          and exists (
            select 1 from contas_excluidas c
             where c.user_id = new.id and c.excluida_em = new.excluida_em
          )
        )
        or (
          old.excluida_em is not null
          and new.excluida_em is null
          and not exists (select 1 from contas_excluidas c where c.user_id = new.id)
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
