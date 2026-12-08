-- Fecha o acesso público às funções que só o pg_cron deve executar.
--
-- enviar_lembretes_aula, enviar_lembretes_mensalidade (0013) e gerar_mensalidades_mensal (0021) são
-- SECURITY DEFINER e nunca tiveram o execute revogado, então qualquer pessoa com a chave pública (anon)
-- conseguia chamá-las por /rest/v1/rpc/<nome> e disparar notificações push repetidas aos alunos.
--
-- No Supabase o schema public concede execute a anon e authenticated por padrão (além de PUBLIC), por isso
-- o revoke cita os três. O pg_cron roda como o dono (postgres) e continua executando normalmente; o app não
-- chama essas funções em lugar nenhum. service_role mantém o acesso.

revoke execute on function enviar_lembretes_aula() from public, anon, authenticated;
revoke execute on function enviar_lembretes_mensalidade() from public, anon, authenticated;
revoke execute on function gerar_mensalidades_mensal() from public, anon, authenticated;
