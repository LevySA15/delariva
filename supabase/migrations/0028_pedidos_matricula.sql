-- Pedido de matrícula pelo QR do check-in.
--
-- Hoje só o dono matricula (matriculas_insert) e quem não está matriculado nem consegue ler a turma
-- (turmas_select), então o aluno novo que escaneia o QR não tem como entrar. Aqui o aluno pede e o dono
-- ou um professor da turma decide.
--
-- Ninguém escreve em pedidos_matricula direto: não há policy de insert/update/delete e o execute das
-- funções abaixo é só de usuário logado. As quatro funções são SECURITY DEFINER e conferem sozinhas quem
-- pode o quê. O professor ganha apenas o poder de decidir pedidos pendentes da própria turma; a regra
-- geral de matrícula (dono) continua como está.

create type status_pedido_matricula as enum ('pendente', 'aceito', 'recusado');

create table pedidos_matricula (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references turmas (id) on delete cascade,
  aluno_id uuid not null references profiles (id) on delete cascade,
  status status_pedido_matricula not null default 'pendente',
  created_at timestamptz not null default now(),
  decidido_por uuid references profiles (id) on delete set null,
  decidido_em timestamptz,
  unique (turma_id, aluno_id)
);

create index on pedidos_matricula (aluno_id);
create index on pedidos_matricula (decidido_por);

alter table pedidos_matricula enable row level security;

-- Leitura direta: o próprio aluno, o dono e quem leciona a turma. Escrita: só pelas funções.
create policy pedidos_matricula_select on pedidos_matricula for select
  using (
    aluno_id = (select auth.uid())
    or (select is_dono())
    or leciona_turma(turma_id)
  );

revoke all on table pedidos_matricula from anon;
revoke insert, update, delete on table pedidos_matricula from authenticated;

-- =========================================================
-- Situação da pessoa diante do QR de uma turma
-- =========================================================
-- Existe porque quem não é matriculado não lê a turma: devolve só o necessário para a tela do check-in.
create or replace function situacao_checkin(p_turma_id uuid)
returns table (turma_nome text, dias_semana int[], horario_inicio time, horario_fim time, situacao text)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_turma turmas%rowtype;
  v_papel user_role;
  v_status status_pedido_matricula;
  v_situacao text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_turma from turmas where id = p_turma_id;
  if not found then
    return;
  end if;

  select role into v_papel from profiles where id = v_uid;

  if exists (
    select 1 from matriculas where turma_id = p_turma_id and aluno_id = v_uid and ativo = true
  ) then
    v_situacao := 'matriculado';
  elsif not v_turma.ativo then
    v_situacao := 'turma_inativa';
  elsif v_papel is null or v_papel not in ('aluno', 'aluno_menor') then
    v_situacao := 'nao_pode_pedir';
  elsif exists (select 1 from lista_espera where turma_id = p_turma_id and aluno_id = v_uid) then
    v_situacao := 'lista_espera';
  else
    select status into v_status from pedidos_matricula where turma_id = p_turma_id and aluno_id = v_uid;
    if v_status = 'pendente' then
      v_situacao := 'pendente';
    elsif v_status = 'recusado' then
      v_situacao := 'recusado';
    else
      v_situacao := 'pode_pedir';
    end if;
  end if;

  return query select v_turma.nome, v_turma.dias_semana, v_turma.horario_inicio, v_turma.horario_fim, v_situacao;
end;
$$;

-- =========================================================
-- O aluno pede para entrar na turma
-- =========================================================
create or replace function pedir_matricula(p_turma_id uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_turma turmas%rowtype;
  v_papel user_role;
  v_nome text;
  v_pedido pedidos_matricula%rowtype;
  v_linhas int;
  v_destinatarios uuid[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_turma from turmas where id = p_turma_id;
  if not found then
    raise exception 'turma_inexistente';
  end if;

  select role, full_name into v_papel, v_nome from profiles where id = v_uid;
  if v_papel is null or v_papel not in ('aluno', 'aluno_menor') then
    raise exception 'perfil_nao_pode_pedir';
  end if;

  if not v_turma.ativo then
    raise exception 'turma_inativa';
  end if;

  if exists (
    select 1 from matriculas where turma_id = p_turma_id and aluno_id = v_uid and ativo = true
  ) then
    raise exception 'ja_matriculado';
  end if;

  if exists (select 1 from lista_espera where turma_id = p_turma_id and aluno_id = v_uid) then
    raise exception 'na_lista_de_espera';
  end if;

  select * into v_pedido from pedidos_matricula where turma_id = p_turma_id and aluno_id = v_uid for update;
  if found then
    if v_pedido.status = 'pendente' then
      return 'pendente';
    elsif v_pedido.status = 'recusado' then
      raise exception 'pedido_recusado';
    end if;
    -- Pedido antigo já aceito e a pessoa saiu da turma depois: vale um novo pedido.
    update pedidos_matricula
    set status = 'pendente', created_at = now(), decidido_por = null, decidido_em = null
    where id = v_pedido.id;
  else
    insert into pedidos_matricula (turma_id, aluno_id) values (p_turma_id, v_uid)
    on conflict (turma_id, aluno_id) do nothing;
    get diagnostics v_linhas = row_count;
    if v_linhas = 0 then
      -- Dois cliques ao mesmo tempo: o outro já registrou e avisou.
      return 'pendente';
    end if;
  end if;

  -- Avisa quem pode decidir: o dono e os professores da turma.
  select array_agg(distinct id) into v_destinatarios
  from (
    select id from profiles where role = 'dono'
    union
    select professor_id from turma_professores where turma_id = p_turma_id
  ) quem(id);

  if v_destinatarios is not null then
    insert into notificacoes_enviadas (autor_id, tipo, titulo, corpo, destinatarios_count, destinatarios)
    values (
      null,
      'matricula',
      'Pedido de matrícula',
      v_nome || ' pediu para entrar na turma ' || v_turma.nome || '.',
      array_length(v_destinatarios, 1),
      v_destinatarios
    );
  end if;

  return 'pendente';
end;
$$;

-- =========================================================
-- Pedidos que a pessoa logada pode decidir
-- =========================================================
-- Só nome, turma e data: nada de e-mail ou telefone. Quem já foi matriculado por fora não aparece.
create or replace function pedidos_pendentes()
returns table (pedido_id uuid, turma_id uuid, turma_nome text, aluno_nome text, aluno_menor boolean, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select p.id, p.turma_id, t.nome, pr.full_name, pr.role = 'aluno_menor', p.created_at
  from pedidos_matricula p
  join turmas t on t.id = p.turma_id
  join profiles pr on pr.id = p.aluno_id
  where p.status = 'pendente'
    and (is_dono() or leciona_turma(p.turma_id))
    and not exists (
      select 1 from matriculas m where m.turma_id = p.turma_id and m.aluno_id = p.aluno_id and m.ativo = true
    )
  order by p.created_at, p.id;
$$;

-- =========================================================
-- O dono ou um professor da turma decide
-- =========================================================
-- Devolve 'matriculado', 'lista_espera' (turma cheia) ou 'recusado'.
create or replace function decidir_pedido(p_pedido_id uuid, p_aceitar boolean)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_pedido pedidos_matricula%rowtype;
  v_turma turmas%rowtype;
  v_ocupadas int;
  v_resultado text;
  v_corpo text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_pedido from pedidos_matricula where id = p_pedido_id for update;
  if not found then
    raise exception 'pedido_inexistente';
  end if;

  if not (is_dono() or leciona_turma(v_pedido.turma_id)) then
    raise exception 'sem_permissao';
  end if;

  if v_pedido.status <> 'pendente' then
    raise exception 'pedido_ja_decidido';
  end if;

  -- Trava a turma para que dois aceites ao mesmo tempo não estourem a capacidade.
  select * into v_turma from turmas where id = v_pedido.turma_id for update;

  if p_aceitar then
    select count(*) into v_ocupadas from matriculas where turma_id = v_pedido.turma_id and ativo = true;

    if v_turma.capacidade_maxima is not null
       and v_ocupadas >= v_turma.capacidade_maxima
       and not exists (
         select 1 from matriculas
         where turma_id = v_pedido.turma_id and aluno_id = v_pedido.aluno_id and ativo = true
       )
    then
      insert into lista_espera (turma_id, aluno_id) values (v_pedido.turma_id, v_pedido.aluno_id)
      on conflict (turma_id, aluno_id) do nothing;
      v_resultado := 'lista_espera';
      v_corpo := 'Sua vaga ficou na lista de espera. A academia avisa quando abrir.';
    else
      insert into matriculas (turma_id, aluno_id, ativo) values (v_pedido.turma_id, v_pedido.aluno_id, true)
      on conflict (turma_id, aluno_id) do update set ativo = true;
      delete from lista_espera where turma_id = v_pedido.turma_id and aluno_id = v_pedido.aluno_id;
      v_resultado := 'matriculado';
      v_corpo := 'Seu pedido foi aceito. Escaneie o QR da aula para marcar presença.';
    end if;

    update pedidos_matricula set status = 'aceito', decidido_por = v_uid, decidido_em = now()
    where id = v_pedido.id;
  else
    update pedidos_matricula set status = 'recusado', decidido_por = v_uid, decidido_em = now()
    where id = v_pedido.id;
    v_resultado := 'recusado';
    v_corpo := 'Seu pedido para entrar nesta turma não foi aceito. Fale com a academia.';
  end if;

  insert into notificacoes_enviadas (autor_id, tipo, titulo, corpo, destinatarios_count, destinatarios)
  values (null, 'matricula', v_turma.nome, v_corpo, 1, array[v_pedido.aluno_id]);

  return v_resultado;
end;
$$;

-- No Supabase o schema public concede execute a anon e authenticated além de PUBLIC (ver 0025):
-- fecha para todos e libera só para quem está logado.
revoke execute on function situacao_checkin(uuid) from public, anon;
revoke execute on function pedir_matricula(uuid) from public, anon;
revoke execute on function pedidos_pendentes() from public, anon;
revoke execute on function decidir_pedido(uuid, boolean) from public, anon;
grant execute on function situacao_checkin(uuid) to authenticated;
grant execute on function pedir_matricula(uuid) to authenticated;
grant execute on function pedidos_pendentes() to authenticated;
grant execute on function decidir_pedido(uuid, boolean) to authenticated;
