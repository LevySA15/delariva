-- Testes da migration 0033: nenhuma função SECURITY DEFINER de `public` pode ser chamada sem login.
--   systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 bash supabase/testes/montar.sh supabase/testes/funcoes-sem-login.test.sql

\ir ajudas.sql

do $$
declare
  abertas text;
  gatilhos text;
  soltas text;
begin
  select string_agg(p.proname, ', ' order by p.proname) into abertas
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute');
  assert abertas is null, 'anon ainda executa: ' || abertas;

  select string_agg(p.proname, ', ' order by p.proname) into gatilhos
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype = 'trigger'::regtype
     and has_function_privilege('authenticated', p.oid, 'execute');
  assert gatilhos is null, 'gatilho chamável por quem está logado: ' || gatilhos;

  select string_agg(p.proname, ', ' order by p.proname) into soltas
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname = 'prazo_para_recuperar_conta'
     and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false);
  assert soltas is null, 'sem search_path fixo: ' || soltas;
end $$;

-- As regras de `profiles` usam três dessas funções: quem está logado continua lendo, e os gatilhos continuam rodando.
do $$
declare
  aluno uuid := t.usuario('Segue Lendo');
  professor uuid := t.usuario('Segue Avisando', 'professor');
  r text;
begin
  perform t.como(aluno);
  r := t.erro('select count(*) from profiles');
  assert r = 'ok', 'aluno logado tem de continuar lendo perfis, deu ' || r;
  perform t.admin();

  r := t.erro(format('insert into mural_avisos (autor_id, titulo, mensagem) values (%L, %L, %L)', professor, 'Aviso', 'Texto'));
  assert r = 'ok', 'gatilho do mural tem de continuar funcionando, deu ' || r;
end $$;

select 'funcoes-sem-login: ok' as resultado;
