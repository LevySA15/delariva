-- Testes da migration 0029 (excluir a própria conta). Rodam com `montar.sh` num Postgres descartável.
-- Cada cenário é um bloco `do` com `assert`; qualquer falha derruba o psql (ON_ERROR_STOP).

create schema t;
grant usage on schema t to public;

-- Cria uma conta completa (auth + perfil com dados pessoais + sessões + tokens) e devolve o id.
create function t.usuario(p_nome text, p_papel text default 'aluno') returns uuid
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

create function t.como(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function t.sem_login() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role authenticated';
end $$;

create function t.admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Executa um comando e devolve 'ok' ou 'SQLSTATE:mensagem' (para afirmar sobre erros esperados).
create function t.erro(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;
grant execute on all functions in schema t to public;

-- ===========================================================================================================
-- 1. Aluno completo: tudo o que é pessoal some, o financeiro e a presença ficam, a conversa dos outros não é tocada
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Aluno Um');
  colega uuid := t.usuario('Colega Dois');
  terceiro uuid := t.usuario('Terceiro Tres');
  prof uuid := t.usuario('Prof Quatro', 'professor');
  turma uuid; turma_b uuid; aula uuid; plano uuid; grad uuid; conv_ac uuid; conv_ct uuid;
  r record;
begin
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma A', 'adulto', '19:00', '20:00') returning id into turma;
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma B', 'adulto', '20:00', '21:00') returning id into turma_b;
  insert into matriculas (turma_id, aluno_id) values (turma, aluno), (turma, colega);
  insert into lista_espera (turma_id, aluno_id) values (turma_b, aluno);
  insert into turma_professores (turma_id, professor_id) values (turma, aluno);
  insert into chat_turma_mensagens (turma_id, autor_id, mensagem) values (turma, aluno, 'oi turma'), (turma, colega, 'olá');
  insert into mural_avisos (autor_id, titulo, mensagem) values (aluno, 'aviso do aluno', 'texto');
  insert into chat_leituras (usuario_id, contexto_tipo, contexto_id) values (aluno, 'turma', turma);
  insert into push_tokens (user_id, token) values (aluno, 'token-do-aluno');

  insert into conversas_diretas (participante_a, participante_b) values (least(aluno, colega), greatest(aluno, colega)) returning id into conv_ac;
  insert into mensagens_diretas (conversa_id, autor_id, mensagem) values (conv_ac, aluno, 'dm do aluno'), (conv_ac, colega, 'dm do colega');
  insert into conversas_diretas (participante_a, participante_b) values (least(colega, terceiro), greatest(colega, terceiro)) returning id into conv_ct;
  insert into mensagens_diretas (conversa_id, autor_id, mensagem) values (conv_ct, colega, 'colega fala com terceiro'), (conv_ct, terceiro, 'terceiro responde');

  insert into graduacoes (aluno_id, professor_id, faixa_categoria, faixa, grau, observacao)
    values (aluno, prof, 'adulto', 'azul', 1, 'João Silva foi muito bem') returning id into grad;
  insert into avaliacoes (aluno_id, professor_id, comentario, graduacao_id) values (aluno, prof, 'comentário com nome', grad);
  insert into aulas (turma_id, data, professor_id) values (turma, current_date, prof) returning id into aula;
  insert into presencas (aula_id, aluno_id, registrado_por) values (aula, aluno, prof);
  insert into planos (nome, valor) values ('Mensal', 100) returning id into plano;
  insert into mensalidades (aluno_id, plano_id, mes_referencia, valor, status, data_pagamento)
    values (aluno, plano, date_trunc('month', current_date)::date, 100, 'pago', current_date);

  perform t.como(aluno);
  perform excluir_minha_conta();
  perform t.admin();

  -- some o que é pessoal / de comunicação
  assert (select count(*) from mensagens_diretas where autor_id = aluno) = 0, 'DMs do aluno deveriam ter sumido';
  assert (select count(*) from conversas_diretas where id = conv_ac) = 0, 'conversa do aluno com o colega deveria ter sumido';
  assert (select count(*) from chat_turma_mensagens where autor_id = aluno) = 0, 'mensagens da turma do aluno deveriam ter sumido';
  assert (select count(*) from mural_avisos where autor_id = aluno) = 0, 'avisos do aluno deveriam ter sumido';
  assert (select count(*) from chat_leituras where usuario_id = aluno) = 0, 'leituras de chat';
  assert (select count(*) from matriculas where aluno_id = aluno) = 0, 'matrículas';
  assert (select count(*) from lista_espera where aluno_id = aluno) = 0, 'lista de espera';
  assert (select count(*) from turma_professores where professor_id = aluno) = 0, 'vínculo de instrutor';
  assert (select count(*) from push_tokens where user_id = aluno) = 0, 'tokens de push';
  assert (select count(*) from avaliacoes where aluno_id = aluno) = 0, 'avaliações sobre o aluno';
  assert (select count(*) from graduacoes where aluno_id = aluno) = 0, 'graduações do aluno';

  -- a conversa do colega com o terceiro continua inteira
  assert (select count(*) from conversas_diretas where id = conv_ct) = 1, 'conversa colega-terceiro não pode sumir';
  assert (select count(*) from mensagens_diretas where conversa_id = conv_ct) = 2, 'mensagens colega-terceiro não podem sumir';
  assert (select count(*) from matriculas where aluno_id = colega) = 1, 'matrícula do colega intacta';

  -- o perfil fica, anonimizado
  select * into r from profiles where id = aluno;
  assert r.full_name = 'Conta excluída', 'nome anonimizado: ' || r.full_name;
  assert r.email is null and r.phone is null and r.avatar_url is null and r.cover_url is null, 'contato/fotos nulos';
  assert r.birth_date is null and r.bio is null and r.instagram is null and r.cidade is null and r.data_entrada is null, 'resto pessoal nulo';
  assert r.role = 'aluno', 'role não muda';

  -- o acesso é fechado
  select * into r from auth.users where id = aluno;
  assert r.email = 'excluida-' || aluno || '@excluida.invalid', 'e-mail trocado: ' || coalesce(r.email, 'null');
  assert r.encrypted_password is null, 'senha invalidada';
  assert r.phone is null and coalesce(r.phone_change, '') = '' and coalesce(r.email_change, '') = '', 'telefone e e-mail pendentes limpos';
  assert r.raw_user_meta_data = '{}'::jsonb, 'metadados limpos';
  assert r.banned_until = 'infinity', 'conta banida';
  assert (select count(*) from auth.identities where user_id = aluno) = 0, 'identidades';
  assert (select count(*) from auth.sessions where user_id = aluno) = 0, 'sessões';
  assert (select count(*) from auth.refresh_tokens where user_id = aluno::text) = 0, 'refresh tokens';
  assert (select count(*) from auth.one_time_tokens where user_id = aluno) = 0, 'tokens de uso único';
  assert (select count(*) from auth.mfa_factors where user_id = aluno) = 0, 'fatores MFA';
  assert (select count(*) from auth.flow_state where user_id = aluno) = 0, 'estado de fluxo (PKCE)';

  -- o que fica
  assert (select count(*) from mensalidades where aluno_id = aluno and status = 'pago') = 1, 'mensalidade paga continua';
  assert (select count(*) from presencas where aluno_id = aluno) = 1, 'presença continua';
  assert (select count(*) from contas_excluidas where user_id = aluno) = 1, 'exclusão registrada';
end $$;

-- ===========================================================================================================
-- 2. Bloqueios: devolvem o motivo, a exclusão recusa e NADA muda
-- ===========================================================================================================
do $$
declare
  dono uuid := t.usuario('Dono', 'dono');
  prof uuid := t.usuario('Professor', 'professor');
  resp uuid := t.usuario('Responsavel', 'responsavel');
  menor uuid := t.usuario('Menor', 'aluno_menor');
  pendente uuid := t.usuario('Aluno Pendente');
  atrasado uuid := t.usuario('Aluno Atrasado');
  limpo uuid := t.usuario('Aluno Limpo');
  v text; e text; caso record;
begin
  insert into responsaveis_alunos (responsavel_id, aluno_id) values (resp, menor);
  insert into mensalidades (aluno_id, mes_referencia, valor, status) values (pendente, date_trunc('month', current_date)::date, 100, 'pendente');
  insert into mensalidades (aluno_id, mes_referencia, valor, status) values (atrasado, date_trunc('month', current_date - interval '1 month')::date, 100, 'atrasado');
  insert into mensalidades (aluno_id, mes_referencia, valor, status, tipo, descricao) values (limpo, date_trunc('month', current_date)::date, 100, 'pago', 'mensalidade', null);

  for caso in
    select * from (values
      (dono, 'equipe'), (prof, 'equipe'), (resp, 'dependentes'),
      (pendente, 'mensalidade_aberta'), (atrasado, 'mensalidade_aberta')
    ) as c(quem, esperado)
  loop
    perform t.como(caso.quem);
    select motivo_bloqueio_exclusao() into v;
    e := t.erro('select excluir_minha_conta()');
    perform t.admin();
    assert v = caso.esperado, 'motivo esperado ' || caso.esperado || ', veio ' || coalesce(v, 'nulo');
    assert e = 'P0001:conta_nao_pode_ser_excluida:' || caso.esperado, 'erro da exclusão: ' || e;
    assert (select full_name from profiles where id = caso.quem) not in ('Conta excluída'), 'nada pode ter mudado no perfil';
    assert (select count(*) from contas_excluidas where user_id = caso.quem) = 0, 'não pode registrar exclusão';
    assert (select banned_until from auth.users where id = caso.quem) is null, 'conta não pode ter sido banida';
  end loop;

  -- aluno menor PODE excluir; aluno sem pendência também
  perform t.como(limpo);
  select motivo_bloqueio_exclusao() into v;
  perform t.admin();
  assert v is null, 'aluno sem pendência deveria estar liberado, veio ' || coalesce(v, 'nulo');
  perform t.como(menor);
  select motivo_bloqueio_exclusao() into v;
  perform t.admin();
  assert v is null, 'aluno menor deveria estar liberado, veio ' || coalesce(v, 'nulo');
end $$;

-- ===========================================================================================================
-- 3. Isolamento e permissões
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Pessoa A');
  b uuid := t.usuario('Pessoa B');
  turma uuid; e text;
begin
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma Iso', 'adulto', '19:00', '20:00') returning id into turma;
  insert into matriculas (turma_id, aluno_id) values (turma, a), (turma, b);
  insert into chat_turma_mensagens (turma_id, autor_id, mensagem) values (turma, b, 'mensagem do B');

  -- sem login
  perform t.sem_login();
  e := t.erro('select motivo_bloqueio_exclusao()');
  assert e like '42501:%', 'motivo sem login deveria dar 42501, deu ' || e;
  e := t.erro('select excluir_minha_conta()');
  assert e like '42501:%', 'exclusão sem login deveria dar 42501, deu ' || e;
  perform t.admin();

  -- permissões de execução
  assert not has_function_privilege('anon', 'public.excluir_minha_conta()', 'execute'), 'anon não pode excluir';
  assert not has_function_privilege('anon', 'public.motivo_bloqueio_exclusao()', 'execute'), 'anon não pode consultar';
  assert has_function_privilege('authenticated', 'public.excluir_minha_conta()', 'execute'), 'authenticated precisa poder excluir';
  assert has_function_privilege('authenticated', 'public.motivo_bloqueio_exclusao()', 'execute'), 'authenticated precisa poder consultar';

  -- a conta A some; a B fica como estava
  perform t.como(a);
  perform excluir_minha_conta();
  perform t.admin();
  assert (select full_name from profiles where id = b) = 'Pessoa B', 'perfil do B intacto';
  assert (select count(*) from matriculas where aluno_id = b) = 1, 'matrícula do B intacta';
  assert (select count(*) from chat_turma_mensagens where autor_id = b) = 1, 'mensagem do B intacta';
  assert (select banned_until from auth.users where id = b) is null, 'B não foi banido';
  assert (select count(*) from contas_excluidas where user_id = b) = 0, 'B não foi registrado como excluído';
end $$;

-- ===========================================================================================================
-- 4. Duas vezes seguidas (duplo clique): a segunda não falha nem duplica
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Clique Duplo');
  e text;
begin
  perform t.como(a);
  perform excluir_minha_conta();
  e := t.erro('select excluir_minha_conta()');
  perform t.admin();
  assert e = 'ok', 'a segunda chamada não pode falhar: ' || e;
  assert (select count(*) from contas_excluidas where user_id = a) = 1, 'só uma linha em contas_excluidas';
  assert (select full_name from profiles where id = a) = 'Conta excluída', 'continua anonimizada';
end $$;

-- ===========================================================================================================
-- 5. Gerador de mensalidades: não cobra conta excluída, continua cobrando as outras, mantém as permissões da 0025
-- ===========================================================================================================
do $$
declare
  excluido uuid := t.usuario('Saiu da Academia');
  ativo uuid := t.usuario('Continua na Academia');
  mes_atual date := date_trunc('month', current_date)::date;
  antigo date := date_trunc('month', current_date - interval '2 months')::date;
begin
  insert into mensalidades (aluno_id, mes_referencia, valor, status, data_pagamento) values
    (excluido, antigo, 100, 'pago', current_date), (ativo, antigo, 100, 'pago', current_date);

  perform t.como(excluido);
  perform excluir_minha_conta();
  perform t.admin();

  perform gerar_mensalidades_mensal();

  assert (select count(*) from mensalidades where aluno_id = ativo and mes_referencia = mes_atual) = 1,
    'o aluno ativo precisa ganhar a mensalidade do mês';
  assert (select count(*) from mensalidades where aluno_id = excluido and mes_referencia = mes_atual) = 0,
    'conta excluída NÃO pode ganhar mensalidade nova';

  assert not has_function_privilege('anon', 'public.gerar_mensalidades_mensal()', 'execute'), 'anon sem acesso (0025)';
  assert not has_function_privilege('authenticated', 'public.gerar_mensalidades_mensal()', 'execute'), 'authenticated sem acesso (0025)';
  assert has_function_privilege('service_role', 'public.gerar_mensalidades_mensal()', 'execute'), 'service_role mantém o acesso';
end $$;

-- ===========================================================================================================
-- 6. Aluno menor: o vínculo com o responsável sai, o responsável fica intacto
-- ===========================================================================================================
do $$
declare
  resp uuid := t.usuario('Mae do Menor', 'responsavel');
  menor uuid := t.usuario('Menor Excluindo', 'aluno_menor');
begin
  insert into responsaveis_alunos (responsavel_id, aluno_id) values (resp, menor);
  perform t.como(menor);
  perform excluir_minha_conta();
  perform t.admin();
  assert (select count(*) from responsaveis_alunos where aluno_id = menor) = 0, 'vínculo do menor removido';
  assert (select full_name from profiles where id = resp) = 'Mae do Menor', 'responsável intacto';
  assert (select role from profiles where id = menor) = 'aluno_menor', 'papel do menor não muda';
  assert (select banned_until from auth.users where id = resp) is null, 'responsável não foi banido';
end $$;

-- ===========================================================================================================
-- 7. Adulteração: ninguém mexe em contas_excluidas pela API
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Tentando Burlar');
  e text;
begin
  perform t.como(a);
  e := t.erro('select * from contas_excluidas');
  assert e like '42501:%', 'select deveria dar 42501, deu ' || e;
  e := t.erro('insert into contas_excluidas (user_id) values (''' || a || ''')');
  assert e like '42501:%', 'insert deveria dar 42501, deu ' || e;
  e := t.erro('update contas_excluidas set excluida_em = now()');
  assert e like '42501:%', 'update deveria dar 42501, deu ' || e;
  e := t.erro('delete from contas_excluidas');
  assert e like '42501:%', 'delete deveria dar 42501, deu ' || e;
  perform t.admin();
end $$;

-- ===========================================================================================================
-- 8. Tabela temporária com o nome de uma tabela do sistema não pode enganar as funções (search_path)
-- ===========================================================================================================
do $$
declare
  devedor uuid := t.usuario('Devedor Esperto');
  dono uuid := t.usuario('Dono Esperto', 'dono');
  e text;
begin
  insert into mensalidades (aluno_id, mes_referencia, valor, status) values (devedor, date_trunc('month', current_date)::date, 100, 'pendente');

  -- o devedor "esconde" a própria dívida atrás de uma tabela temporária vazia com o mesmo nome
  perform t.como(devedor);
  execute 'create temp table mensalidades (aluno_id uuid, status text)';
  e := t.erro('select excluir_minha_conta()');
  execute 'drop table pg_temp.mensalidades';
  perform t.admin();
  assert e = 'P0001:conta_nao_pode_ser_excluida:mensalidade_aberta', 'tabela temporária burlou o bloqueio de dívida: ' || e;
  assert (select full_name from profiles where id = devedor) = 'Devedor Esperto', 'a conta do devedor não pode ter sido anonimizada';

  -- o dono "se disfarça" de aluno com uma tabela temporária profiles
  perform t.como(dono);
  execute 'create temp table profiles (id uuid, role text)';
  execute format('insert into pg_temp.profiles values (%L, ''aluno'')', dono);
  declare v text; begin select motivo_bloqueio_exclusao() into v; assert v = 'equipe', 'tabela temporária disfarçou o dono: ' || coalesce(v, 'nulo'); end;
  execute 'drop table pg_temp.profiles';
  perform t.admin();
end $$;
