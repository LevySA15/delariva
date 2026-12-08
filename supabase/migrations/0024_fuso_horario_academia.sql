-- Fuso horário da academia (America/Sao_Paulo) nas rotinas do banco.
--
-- O Postgres do Supabase roda em UTC por padrão. current_date / current_time devolvem a data e a hora de
-- UTC, que estão 3 horas à frente de Brasília, então:
--   * lembrete de aula: comparava a hora UTC com o horário local da turma (disparava ~3 h fora de hora);
--   * lembrete de mensalidade: "hoje" virava o dia seguinte a partir das 21h de Brasília;
--   * check-in por QR: depois das 21h de Brasília a presença ia para a aula do dia seguinte.
-- Aqui cada função passa a calcular a data/hora em Brasília. Se o banco já estiver configurado para esse
-- fuso, o resultado é idêntico (a conversão é idempotente), então é seguro rodar de qualquer jeito.
--
-- Esta migration deve ser aplicada ANTES do deploy do app que passa a usar a data de Brasília na chamada
-- (lib/datas.ts), para a chamada manual e o check-in por QR concordarem sobre qual é o "hoje".
-- Os crons continuam os mesmos; só o corpo das funções muda. gerar_mensalidades_mensal() não precisa de
-- ajuste: roda às 06:00 UTC do dia 1 (03:00 em Brasília), quando as duas datas coincidem.

-- =========================================================
-- Lembrete de mensalidade: vence em 3 dias ou venceu ontem
-- =========================================================
create or replace function enviar_lembretes_mensalidade()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_destinatarios uuid[];
begin
  select array_agg(distinct aluno_id) into v_destinatarios
  from mensalidades
  where status <> 'pago' and data_vencimento = v_hoje + 3;

  if v_destinatarios is not null then
    insert into notificacoes_enviadas (tipo, titulo, corpo, destinatarios_count, destinatarios)
    values ('mensalidade', 'Mensalidade vencendo', 'Sua mensalidade vence em 3 dias.', array_length(v_destinatarios, 1), v_destinatarios);
  end if;

  select array_agg(distinct aluno_id) into v_destinatarios
  from mensalidades
  where status <> 'pago' and data_vencimento = v_hoje - 1;

  if v_destinatarios is not null then
    insert into notificacoes_enviadas (tipo, titulo, corpo, destinatarios_count, destinatarios)
    values ('mensalidade', 'Mensalidade atrasada', 'Sua mensalidade está atrasada.', array_length(v_destinatarios, 1), v_destinatarios);
  end if;
end;
$$;

-- =========================================================
-- Lembrete de aula: começa em ~30 min (cron a cada 15 min)
-- =========================================================
create or replace function enviar_lembretes_aula()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_hoje date := v_agora::date;
  v_hora time := v_agora::time;
  v_turma record;
  v_destinatarios uuid[];
begin
  for v_turma in
    select id, nome
    from turmas
    where ativo = true
      and extract(dow from v_hoje)::int = any(dias_semana)
      and horario_inicio between (v_hora + interval '25 minutes') and (v_hora + interval '35 minutes')
  loop
    select array_agg(distinct aluno_id) into v_destinatarios
    from matriculas
    where turma_id = v_turma.id and ativo = true;

    if v_destinatarios is not null then
      insert into notificacoes_enviadas (tipo, titulo, corpo, destinatarios_count, destinatarios)
      values ('aula', v_turma.nome, 'Sua aula começa em 30 minutos.', array_length(v_destinatarios, 1), v_destinatarios);
    end if;
  end loop;
end;
$$;

-- =========================================================
-- Check-in por QR: a aula é a de hoje em Brasília
-- =========================================================
create or replace function checkin_qr(p_turma_id uuid)
returns table (aula_id uuid, ja_estava_presente boolean)
language plpgsql security definer set search_path = public
as $$
declare
  v_aluno_id uuid := auth.uid();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_aula_id uuid;
  v_ja_presente boolean;
begin
  if v_aluno_id is null then
    raise exception 'not_authenticated';
  end if;

  if not exists (
    select 1 from matriculas
    where turma_id = p_turma_id and aluno_id = v_aluno_id and ativo = true
  ) then
    raise exception 'nao_matriculado';
  end if;

  insert into aulas (turma_id, data)
  values (p_turma_id, v_hoje)
  on conflict (turma_id, data) do nothing;

  select id into v_aula_id from aulas where turma_id = p_turma_id and data = v_hoje;

  select presente into v_ja_presente from presencas where presencas.aula_id = v_aula_id and presencas.aluno_id = v_aluno_id;

  insert into presencas (aula_id, aluno_id, presente, registrado_por)
  values (v_aula_id, v_aluno_id, true, v_aluno_id)
  on conflict (aula_id, aluno_id) do update set presente = true;

  return query select v_aula_id, coalesce(v_ja_presente, false);
end;
$$;

revoke execute on function checkin_qr(uuid) from public;
revoke execute on function checkin_qr(uuid) from anon;
grant execute on function checkin_qr(uuid) to authenticated;
