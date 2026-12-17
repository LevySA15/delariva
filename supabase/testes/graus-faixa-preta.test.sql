-- Testes da migration 0032 (graus da faixa preta de 0 a 10). Rodam com `montar.sh`:
--   systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 bash supabase/testes/montar.sh supabase/testes/graus-faixa-preta.test.sql
-- O retroativo (graduações gravadas com a regra antiga, 0 a 4) roda com MIGRACOES_ATE=0031 e carrega a 0032 por \ir.

\ir ajudas.sql

-- ===========================================================================================================
-- 1. Faixa preta adulta aceita 0 a 10; coloridas e infantis seguem em 0 a 4
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Mestre Dos Graus');
  grau int;
  r text;
begin
  for grau in 0..10 loop
    r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, %L, %L, %s)',
      aluno, 'adulto', 'preta', grau));
    assert r = 'ok', format('preta adulta grau %s deveria passar, deu %s', grau, r);
  end loop;

  for grau in 0..4 loop
    r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, %L, %L, %s)',
      aluno, 'adulto', 'marrom', grau));
    assert r = 'ok', format('marrom grau %s deveria passar, deu %s', grau, r);
    r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, %L, %L, %s)',
      aluno, 'infantil', 'verde', grau));
    assert r = 'ok', format('verde infantil grau %s deveria passar, deu %s', grau, r);
  end loop;
end $$;

-- ===========================================================================================================
-- 2. O que continua proibido: acima de 10, negativo, grau 5+ fora da preta adulta
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Grau Proibido');
  r text;
begin
  r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, ''adulto'', ''preta'', 11)', aluno));
  assert r like '23514:%', format('preta grau 11 tem de violar a regra, deu %s', r);

  r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, ''adulto'', ''preta'', -1)', aluno));
  assert r like '23514:%', format('grau negativo tem de violar a regra, deu %s', r);

  r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, ''adulto'', ''marrom'', 5)', aluno));
  assert r like '23514:%', format('marrom grau 5 tem de violar a regra, deu %s', r);

  r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, ''adulto'', ''azul'', 7)', aluno));
  assert r like '23514:%', format('azul grau 7 tem de violar a regra, deu %s', r);

  r := t.erro(format('insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (%L, ''infantil'', ''preta'', 5)', aluno));
  assert r like '23514:%', format('preta infantil grau 5 tem de violar a regra, deu %s', r);
end $$;

-- ===========================================================================================================
-- 3. Mexer num registro existente também passa pela regra (update)
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Sobe De Grau');
  id_grad uuid;
  r text;
begin
  insert into graduacoes (aluno_id, faixa_categoria, faixa, grau) values (aluno, 'adulto', 'preta', 6) returning id into id_grad;
  assert t.erro(format('update graduacoes set grau = 7 where id = %L', id_grad)) = 'ok', 'preta 6 -> 7 passa';

  r := t.erro(format('update graduacoes set faixa = ''roxa'' where id = %L', id_grad));
  assert r like '23514:%', format('trocar para roxa mantendo grau 7 tem de violar a regra, deu %s', r);
end $$;

select 'graus-faixa-preta: ok' as resultado;
