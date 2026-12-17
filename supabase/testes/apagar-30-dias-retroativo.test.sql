-- Retroativo da migration 0031: contas excluídas ANTES dela (0029/0030) já foram anonimizadas na hora; a 0031 precisa
-- tratá-las como definitivas (nada de "recuperar", nada para a rotina diária mexer). Rodar carregando só até a 0030
-- (a 0031 é aplicada aqui dentro, depois de criar os dados):
--   MIGRACOES_ATE=0030 systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 \
--     bash supabase/testes/montar.sh supabase/testes/apagar-30-dias-retroativo.test.sql

\ir ajudas.sql

do $$
declare
  excluida uuid := t.usuario('Excluiu Antes Da 0031');
  ativa uuid := t.usuario('Ativa Antes Da 0031');
begin
  assert not exists (select 1 from information_schema.columns where table_name = 'contas_excluidas' and column_name = 'anonimizada_em'),
    'este teste precisa rodar só com as migrations até a 0030';

  perform t.como(excluida);
  perform excluir_minha_conta();
  perform t.admin();
  assert (select full_name from profiles where id = excluida) = 'Conta excluída', 'preparação: a exclusão antiga anonimiza na hora';
end $$;

\ir ../migrations/0031_apagar_conta_30_dias.sql

do $$
declare
  excluida uuid := (select user_id from contas_excluidas limit 1);
  ativa uuid := (select id from profiles where full_name = 'Ativa Antes Da 0031');
begin
  assert (select count(*) from contas_excluidas) = 1, 'preparação: uma conta excluída';
  assert (select anonimizada_em from contas_excluidas where user_id = excluida) = (select excluida_em from contas_excluidas where user_id = excluida),
    'a conta excluída antes da 0031 já está anonimizada, com a data original';

  assert finalizar_contas_apagadas() = 0, 'a rotina não tem o que fazer com conta já anonimizada';
  assert (select full_name from profiles where id = excluida) = 'Conta excluída', 'continua anonimizada';

  perform t.como(excluida);
  assert t.erro('select recuperar_minha_conta()') = 'P0001:conta_nao_recuperavel', 'conta antiga não se recupera';
  perform t.admin();
  assert (select excluida_em from profiles where id = excluida) is not null, 'continua marcada';

  assert (select full_name from profiles where id = ativa) = 'Ativa Antes Da 0031', 'quem não excluiu não é tocado';
  assert (select count(*) from contas_excluidas where user_id = ativa) = 0, 'e continua sem registro';
end $$;
