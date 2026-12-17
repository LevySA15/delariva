-- Funções de apoio dos testes de SQL (schema `t`): criar conta completa, agir como um usuário, capturar erro esperado.
-- Incluído pelos arquivos *.test.sql com `\ir ajudas.sql` (caminho relativo a este arquivo).

create schema if not exists t;
grant usage on schema t to public;

-- Cria uma conta completa (auth + perfil com dados pessoais + sessões + tokens) e devolve o id.
create or replace function t.usuario(p_nome text, p_papel text default 'aluno') returns uuid
language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := v_id || '@teste.com';
  v_sessao uuid;
begin
  insert into auth.users (id, email, encrypted_password, raw_user_meta_data, phone, email_change)
  values (
    v_id, v_email, 'hash-da-senha',
    jsonb_build_object('full_name', p_nome, 'role', p_papel, 'birth_date', '2012-05-01'),
    '+5571999990000', 'pendente@teste.com'
  );
  insert into auth.identities (user_id, provider_id, email, identity_data)
  values (v_id, v_id::text, v_email, jsonb_build_object('email', v_email));
  insert into auth.sessions (user_id, user_agent) values (v_id, 'navegador') returning id into v_sessao;
  insert into auth.refresh_tokens (user_id, session_id) values (v_id::text, v_sessao);
  insert into auth.one_time_tokens (user_id) values (v_id);
  insert into auth.mfa_factors (user_id) values (v_id);
  insert into auth.flow_state (user_id, auth_code) values (v_id, 'codigo');

  -- o gatilho handle_new_user criou o perfil como aluno/aluno_menor/responsavel; dono e professor entram por aqui
  -- (auth.uid() nulo, como no SQL Editor)
  if p_papel in ('dono', 'professor') then
    update profiles set role = p_papel::user_role where id = v_id;
  end if;
  update profiles
     set phone = '71 99999-0000', avatar_url = 'https://x/a.png', cover_url = 'https://x/c.png', bio = 'minha bio',
         instagram = 'meuinsta', cidade = 'Salvador', data_entrada = '2024-01-01'
   where id = v_id;
  return v_id;
end $$;

create or replace function t.como(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create or replace function t.sem_login() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role authenticated';
end $$;

create or replace function t.admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Executa um comando e devolve 'ok' ou 'SQLSTATE:mensagem' (para afirmar sobre erros esperados).
create or replace function t.erro(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;
-- Recua a data da exclusão (e a marca do perfil) em `p_dias` dias: simula o tempo passando. Chamar como admin.
create or replace function t.envelhecer(p_id uuid, p_dias int) returns void language plpgsql as $$
begin
  update contas_excluidas set excluida_em = excluida_em - make_interval(days => p_dias) where user_id = p_id;
  update profiles set excluida_em = (select c.excluida_em from contas_excluidas c where c.user_id = p_id) where id = p_id;
end $$;

-- A pessoa apaga a conta, 31 dias passam e a rotina diária roda: o estado FINAL (anonimizado) da exclusão.
create or replace function t.excluir_de_vez(p_id uuid) returns void language plpgsql as $$
begin
  perform t.como(p_id);
  perform excluir_minha_conta();
  perform t.admin();
  perform t.envelhecer(p_id, 31);
  perform finalizar_contas_apagadas();
end $$;
grant execute on all functions in schema t to public;
