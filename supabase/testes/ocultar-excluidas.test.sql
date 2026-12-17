-- Testes da migration 0030 (conta excluída some das listas: profiles.excluida_em). Rodam com `montar.sh`:
--   systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 bash supabase/testes/montar.sh supabase/testes/ocultar-excluidas.test.sql
-- O retroativo (contas excluídas ANTES da 0030) fica em ocultar-excluidas-retroativo.test.sql.

\ir ajudas.sql

-- ===========================================================================================================
-- 1. Excluir a conta marca o perfil (e só o dele), com a mesma data de contas_excluidas
-- ===========================================================================================================
do $$
declare
  saiu uuid := t.usuario('Saiu Da Academia');
  ficou uuid := t.usuario('Ficou Na Academia');
  quando timestamptz;
begin
  assert (select excluida_em from profiles where id = saiu) is null, 'antes de excluir, excluida_em é nulo';

  perform t.como(saiu);
  perform excluir_minha_conta();
  perform t.admin();

  select excluida_em into quando from contas_excluidas where user_id = saiu;
  assert quando is not null, 'contas_excluidas registra a data';
  assert (select excluida_em from profiles where id = saiu) = quando, 'o perfil carrega a mesma data de contas_excluidas';
  assert (select excluida_em from profiles where id = ficou) is null, 'quem não excluiu não pode ser marcado';
end $$;

-- ===========================================================================================================
-- 2. Duas vezes seguidas: a data não muda e nada falha (duplo clique)
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Clique Duplo Oculto');
  primeira timestamptz;
  e text;
begin
  perform t.como(a);
  perform excluir_minha_conta();
  perform t.admin();
  select excluida_em into primeira from profiles where id = a;

  perform pg_sleep(0.05);
  perform t.como(a);
  e := t.erro('select excluir_minha_conta()');
  perform t.admin();

  assert e = 'ok', 'a segunda chamada não pode falhar: ' || e;
  assert (select excluida_em from profiles where id = a) = primeira, 'a data da primeira exclusão se mantém';
end $$;

-- ===========================================================================================================
-- 3. Ninguém (que não seja dono) se marca como excluído nem desmarca: a marca vem só da função de exclusão
-- ===========================================================================================================
do $$
declare
  curioso uuid := t.usuario('Curioso');
  saiu uuid := t.usuario('Saiu E Tenta Voltar');
  outro uuid := t.usuario('Alvo Do Curioso');
  e text;
begin
  -- aluno ativo tentando se esconder das listas (e das cobranças avulsas)
  perform t.como(curioso);
  e := t.erro('update profiles set excluida_em = now() where id = ''' || curioso || '''');
  assert e like '42501:%', 'aluno não pode se marcar como excluído, deu ' || e;
  -- ...nem esconder outra pessoa (a RLS já barra a linha alheia; sem erro, mas sem efeito)
  perform t.erro('update profiles set excluida_em = now() where id = ''' || outro || '''');
  perform t.admin();
  assert (select excluida_em from profiles where id = curioso) is null, 'o aluno continua sem marca';
  assert (select excluida_em from profiles where id = outro) is null, 'o alvo continua sem marca';

  -- conta já excluída tentando desmarcar a si mesma
  perform t.como(saiu);
  perform excluir_minha_conta();
  e := t.erro('update profiles set excluida_em = null where id = ''' || saiu || '''');
  perform t.admin();
  assert e like '42501:%', 'conta excluída não pode se desmarcar, deu ' || e;
  assert (select excluida_em from profiles where id = saiu) is not null, 'a marca continua';
end $$;

-- ===========================================================================================================
-- 4. Tabela temporária contas_excluidas não deixa o aluno forjar a própria marca (search_path)
-- ===========================================================================================================
do $$
declare
  esperto uuid := t.usuario('Esperto');
  e text;
begin
  perform t.como(esperto);
  execute 'create temp table contas_excluidas (user_id uuid, excluida_em timestamptz)';
  execute format('insert into pg_temp.contas_excluidas values (%L, %L)', esperto, '2026-01-01 00:00:00+00');
  e := t.erro('update profiles set excluida_em = ''2026-01-01 00:00:00+00'' where id = ''' || esperto || '''');
  execute 'drop table pg_temp.contas_excluidas';
  perform t.admin();
  assert e like '42501:%', 'tabela temporária forjou a marca de exclusão: ' || e;
  assert (select excluida_em from profiles where id = esperto) is null, 'sem marca forjada';
end $$;

-- ===========================================================================================================
-- 5. As travas antigas continuam valendo, e o dono segue livre
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Aluno Da Trava');
  dono uuid := t.usuario('Dono Da Trava', 'dono');
  e text;
begin
  perform t.como(aluno);
  e := t.erro('update profiles set role = ''dono'' where id = ''' || aluno || '''');
  assert e like '42501:%', 'aluno virando dono tem de continuar barrado, deu ' || e;
  e := t.erro('update profiles set desconto_percentual = 100 where id = ''' || aluno || '''');
  assert e like '42501:%', 'aluno dando desconto a si tem de continuar barrado, deu ' || e;
  e := t.erro('update profiles set bio = ''nova bio'' where id = ''' || aluno || '''');
  assert e = 'ok', 'aluno editando a própria bio tem de continuar liberado, deu ' || e;

  perform t.como(dono);
  e := t.erro('update profiles set desconto_percentual = 10 where id = ''' || aluno || '''');
  assert e = 'ok', 'dono dando desconto tem de continuar liberado, deu ' || e;
  perform t.admin();
end $$;

-- ===========================================================================================================
-- 6. Permissões das funções da 0029 se mantêm depois de recriar excluir_minha_conta()
-- ===========================================================================================================
do $$
begin
  assert not has_function_privilege('anon', 'public.excluir_minha_conta()', 'execute'), 'anon não executa excluir_minha_conta';
  assert has_function_privilege('authenticated', 'public.excluir_minha_conta()', 'execute'), 'authenticated executa excluir_minha_conta';
  assert not has_function_privilege('anon', 'public.motivo_bloqueio_exclusao()', 'execute'), 'anon não executa motivo_bloqueio_exclusao';
  assert not has_table_privilege('authenticated', 'public.contas_excluidas', 'select'), 'contas_excluidas segue sem acesso pela API';
end $$;
