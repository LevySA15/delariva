-- Ninguém vira dono/professor sozinho, nem muda o próprio desconto.
--
-- Havia dois caminhos para qualquer pessoa com conta (ou só com um e-mail para confirmar) virar DONO e
-- enxergar alunos, menores de idade, financeiro e tudo mais:
--
-- 1) Cadastro: handle_new_user (0002) copiava o perfil de raw_user_meta_data direto para profiles.role,
--    e o formulário de /cadastro oferecia "Dono" e "Professor". Mesmo sem o formulário, a chave pública
--    (anon) permite chamar o signUp mandando {"role": "dono"}.
-- 2) Edição: a política profiles_update deixa a pessoa editar a PRÓPRIA linha inteira, e política de linha
--    não restringe coluna. Então, logada, ela podia mandar update profiles set role = 'dono'. O mesmo valia
--    para desconto_percentual (100% de desconto), dia_vencimento e recebe_pagamento.
--
-- Correção:
-- 1) handle_new_user só aceita aluno, aluno_menor ou responsavel; qualquer outra coisa (inclusive lixo
--    que não é um valor do enum, que antes derrubava o cadastro) vira aluno. Dono e professor passam a ser
--    concedidos pelo dono em Configurações > Usuários.
-- 2) Um gatilho em profiles bloqueia a troca dessas quatro colunas por quem não é dono. Quem escreve sem
--    login de usuário (auth.uid() nulo: SQL Editor, chave de serviço, pg_cron) continua livre, o que
--    mantém possível criar o primeiro dono ou contas de teste direto no banco.
--
-- Não muda nenhuma tela do dono: ele continua trocando perfil, desconto etc. normalmente.

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  papel_pedido text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, full_name, email, role, birth_date)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    new.email,
    case
      when papel_pedido in ('aluno', 'aluno_menor', 'responsavel') then papel_pedido::user_role
      else 'aluno'::user_role
    end,
    nullif(new.raw_user_meta_data ->> 'birth_date', '')::date
  );
  return new;
end;
$$;

create or replace function proteger_colunas_do_perfil()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not is_dono() then
    if new.role is distinct from old.role
      or new.recebe_pagamento is distinct from old.recebe_pagamento
      or new.desconto_percentual is distinct from old.desconto_percentual
      or new.dia_vencimento is distinct from old.dia_vencimento
    then
      raise exception 'Só o dono pode alterar perfil, desconto, dia de vencimento ou recebimento de pagamento.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Função de gatilho: o Postgres só confere permissão ao criar o gatilho, então ninguém precisa de execute.
revoke execute on function proteger_colunas_do_perfil() from public, anon, authenticated;

create trigger profiles_proteger_colunas
  before update on profiles
  for each row execute function proteger_colunas_do_perfil();
