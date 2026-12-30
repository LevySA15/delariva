-- Alerta do Supabase (database linter 0028/0029/0011): funções SECURITY DEFINER chamáveis sem login.
-- Só mexe em permissão e em search_path; nenhuma linha de dado muda.

-- Usadas nas regras de `profiles`: quem está logado precisa continuar executando. As mesmas regras já chamam
-- `is_dono()`, fechada a anon, então quem não tem login já não lia `profiles`.
revoke execute on function
  public.colega_de_turma(uuid),
  public.colega_professor(uuid),
  public.sou_lecionado_por(uuid)
from public, anon;
grant execute on function
  public.colega_de_turma(uuid),
  public.colega_professor(uuid),
  public.sou_lecionado_por(uuid)
to authenticated, service_role;

-- Funções de gatilho: o gatilho dispara sem que ninguém precise de EXECUTE.
revoke execute on function
  public.notificar_mensagem_direta(),
  public.notificar_mensagem_turma(),
  public.notificar_mural_aviso(),
  public.notificar_push()
from public, anon, authenticated;

-- Criada pelo painel do Supabase (gatilho de evento), não existe num banco montado só com as migrations.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

alter function public.prazo_para_recuperar_conta() set search_path = public, pg_temp;
