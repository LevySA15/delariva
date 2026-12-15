-- Corrige o check-in por QR: toda chamada de checkin_qr falhava para aluno matriculado.
--
-- A função devolve `table (aula_id uuid, ja_estava_presente boolean)`, e no PL/pgSQL cada coluna do retorno
-- vira uma variável da função. O `on conflict (aula_id, aluno_id)` do insert em presencas cita `aula_id`,
-- que então era ao mesmo tempo variável e coluna: o Postgres recusa com
--   ERROR 42702: column reference "aula_id" is ambiguous
-- (reproduzido com o texto exato da 0024 num Postgres 16; a função em produção, Postgres 17.6, é idêntica).
-- O app mostrava só "Não foi possível registrar sua presença", então o erro nunca apareceu por si.
--
-- Correção: `#variable_conflict use_column` diz ao PL/pgSQL que, num nome ambíguo, vale a coluna da tabela.
-- O resto da função é exatamente o da 0024. Os nomes das variáveis (v_*) e do parâmetro (p_turma_id) não
-- coincidem com nenhuma coluna, então nada mais muda de significado.

create or replace function checkin_qr(p_turma_id uuid)
returns table (aula_id uuid, ja_estava_presente boolean)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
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
