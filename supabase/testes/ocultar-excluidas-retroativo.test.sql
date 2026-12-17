-- Retroativo da migration 0030: contas excluídas ANTES da 0030 (só com a 0029) passam a ficar marcadas quando a 0030 entra.
-- Rodar carregando só até a 0029 (a 0030 é aplicada aqui dentro, depois de criar os dados):
--   MIGRACOES_ATE=0029 systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 \
--     bash supabase/testes/montar.sh supabase/testes/ocultar-excluidas-retroativo.test.sql

\ir ajudas.sql

do $$
declare
  excluida uuid := t.usuario('Excluiu Antes Da 0030');
  ativa uuid := t.usuario('Ativa Antes Da 0030');
begin
  assert not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'excluida_em'),
    'este teste precisa rodar só com as migrations até a 0029';

  perform t.como(excluida);
  perform excluir_minha_conta();
  perform t.admin();
end $$;

\ir ../migrations/0030_ocultar_contas_excluidas.sql

do $$
declare
  excluida uuid := (select user_id from contas_excluidas limit 1);
begin
  assert (select count(*) from contas_excluidas) = 1, 'preparação: uma conta excluída';
  assert (select excluida_em from profiles where id = excluida) = (select excluida_em from contas_excluidas where user_id = excluida),
    'a conta excluída antes da 0030 precisa ser marcada com a data original';
  assert (select count(*) from profiles where excluida_em is not null) = 1, 'só ela é marcada';
  assert (select full_name from profiles where id = excluida) = 'Conta excluída', 'continua anonimizada';
end $$;
