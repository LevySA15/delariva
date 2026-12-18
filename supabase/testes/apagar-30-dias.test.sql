-- Testes da migration 0031 (conta apagada fica 30 dias recuperável e só depois é anonimizada). Rodam com `montar.sh`:
--   systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 bash supabase/testes/montar.sh supabase/testes/apagar-30-dias.test.sql
-- A anonimização em si (o que some, o que fica) é a mesma da 0029; aqui ela é provada no dia 30, via finalizar_contas_apagadas().

\ir ajudas.sql

-- Monta a vida de um aluno na academia (turmas, conversas, avaliações, financeiro, aparelho de push...) e devolve ids úteis.
create or replace function t.popular(p_aluno uuid, p_colega uuid, p_terceiro uuid, p_prof uuid) returns jsonb
language plpgsql as $$
declare
  turma uuid; turma_b uuid; turma_c uuid; aula uuid; plano uuid; grad uuid; conv_ac uuid; conv_ct uuid;
begin
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma A', 'adulto', '19:00', '20:00') returning id into turma;
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma B', 'adulto', '20:00', '21:00') returning id into turma_b;
  insert into turmas (nome, faixa_etaria, horario_inicio, horario_fim) values ('Turma C', 'adulto', '21:00', '22:00') returning id into turma_c;
  insert into matriculas (turma_id, aluno_id) values (turma, p_aluno), (turma, p_colega);
  insert into matriculas (turma_id, aluno_id, ativo) values (turma_c, p_aluno, false); -- já tinha saído desta turma
  insert into lista_espera (turma_id, aluno_id) values (turma_b, p_aluno);
  insert into chat_turma_mensagens (turma_id, autor_id, mensagem) values (turma, p_aluno, 'oi turma'), (turma, p_colega, 'olá');
  insert into chat_leituras (usuario_id, contexto_tipo, contexto_id) values (p_aluno, 'turma', turma);
  insert into push_tokens (user_id, token) values (p_aluno, 'token-do-aluno');

  insert into conversas_diretas (participante_a, participante_b) values (least(p_aluno, p_colega), greatest(p_aluno, p_colega)) returning id into conv_ac;
  insert into mensagens_diretas (conversa_id, autor_id, mensagem) values (conv_ac, p_aluno, 'dm do aluno'), (conv_ac, p_colega, 'dm do colega');
  insert into conversas_diretas (participante_a, participante_b) values (least(p_colega, p_terceiro), greatest(p_colega, p_terceiro)) returning id into conv_ct;
  insert into mensagens_diretas (conversa_id, autor_id, mensagem) values (conv_ct, p_colega, 'colega fala com terceiro'), (conv_ct, p_terceiro, 'terceiro responde');

  insert into graduacoes (aluno_id, professor_id, faixa_categoria, faixa, grau, observacao)
    values (p_aluno, p_prof, 'adulto', 'azul', 1, 'João Silva foi muito bem') returning id into grad;
  insert into avaliacoes (aluno_id, professor_id, comentario, graduacao_id) values (p_aluno, p_prof, 'comentário com nome', grad);
  insert into aulas (turma_id, data, professor_id) values (turma, current_date, p_prof) returning id into aula;
  insert into presencas (aula_id, aluno_id, registrado_por) values (aula, p_aluno, p_prof);
  insert into planos (nome, valor) values ('Mensal', 100) returning id into plano;
  insert into mensalidades (aluno_id, plano_id, mes_referencia, valor, status, data_pagamento)
    values (p_aluno, plano, date_trunc('month', current_date)::date, 100, 'pago', current_date);

  return jsonb_build_object('turma', turma, 'turma_b', turma_b, 'turma_c', turma_c, 'conv_ac', conv_ac, 'conv_ct', conv_ct);
end $$;
grant execute on function t.popular(uuid, uuid, uuid, uuid) to public;

-- ===========================================================================================================
-- 1. Dia 0: a conta é marcada e sai de cena, mas NADA do que é da pessoa é apagado (só fotos/fila/push/matrícula ativa)
-- ===========================================================================================================
do $$
declare
  aluno uuid := t.usuario('Aluno Um');
  colega uuid := t.usuario('Colega Dois');
  terceiro uuid := t.usuario('Terceiro Tres');
  prof uuid := t.usuario('Prof Quatro', 'professor');
  ids jsonb;
  r record;
begin
  ids := t.popular(aluno, colega, terceiro, prof);

  perform t.como(aluno);
  perform excluir_minha_conta();
  perform t.admin();

  -- marcada, com a mesma data nas duas tabelas e ainda NÃO anonimizada
  select * into r from contas_excluidas where user_id = aluno;
  assert r.excluida_em is not null and r.anonimizada_em is null, 'registrada como apagada, ainda não anonimizada';
  assert (select excluida_em from profiles where id = aluno) = r.excluida_em, 'o perfil carrega a mesma data';
  assert (select excluida_em from profiles where id = colega) is null, 'o colega não é marcado';

  -- o que sai na hora: fotos, fila de espera, aparelho de push; matrícula ativa vira inativa (e fica guardada)
  select * into r from profiles where id = aluno;
  assert r.avatar_url is null and r.cover_url is null, 'fotos saem na hora';
  assert (select count(*) from lista_espera where aluno_id = aluno) = 0, 'fila de espera';
  assert (select count(*) from push_tokens where user_id = aluno) = 0, 'aparelho de push (sem notificação)';
  assert (select count(*) from matriculas where aluno_id = aluno and ativo) = 0, 'nenhuma matrícula ativa';
  assert (select count(*) from matriculas where aluno_id = aluno) = 2, 'as matrículas continuam existindo, só inativas';
  assert (select count(*) from matriculas where aluno_id = colega and ativo) = 1, 'matrícula do colega intacta';
  assert (select cardinality(matriculas_ids) from contas_excluidas where user_id = aluno) = 1,
    'só a matrícula que estava ATIVA fica guardada para a recuperação';

  -- o que NÃO some: dá para recuperar
  assert r.full_name = 'Aluno Um' and r.phone is not null and r.bio = 'minha bio' and r.instagram = 'meuinsta'
    and r.cidade = 'Salvador' and r.birth_date is not null and r.email is not null, 'dados pessoais intactos';
  assert (select count(*) from mensagens_diretas where autor_id = aluno) = 1, 'DMs do aluno continuam';
  assert (select count(*) from conversas_diretas where id = (ids->>'conv_ac')::uuid) = 1, 'conversa continua';
  assert (select count(*) from chat_turma_mensagens where autor_id = aluno) = 1, 'mensagens da turma continuam';
  assert (select count(*) from chat_leituras where usuario_id = aluno) = 1, 'leituras de chat continuam';
  assert (select count(*) from avaliacoes where aluno_id = aluno) = 1, 'avaliações continuam';
  assert (select count(*) from graduacoes where aluno_id = aluno) = 1, 'graduações continuam';
  assert (select count(*) from presencas where aluno_id = aluno) = 1, 'presença continua';
  assert (select count(*) from mensalidades where aluno_id = aluno) = 1, 'mensalidade continua';

  -- o acesso continua: a pessoa precisa entrar para ver o aviso e recuperar
  select * into r from auth.users where id = aluno;
  assert r.email = aluno || '@teste.com' and r.encrypted_password is not null and r.banned_until is null, 'login segue valendo';
  assert (select count(*) from auth.sessions where user_id = aluno) = 1, 'sessão continua';
  assert (select count(*) from auth.identities where user_id = aluno) = 1, 'identidade continua';
end $$;

-- ===========================================================================================================
-- 2. Duplo clique: a segunda chamada não falha e não apaga o que ficou guardado para a recuperação
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Clique Duplo');
  colega uuid := t.usuario('Colega Do Clique');
  terceiro uuid := t.usuario('Terceiro Do Clique');
  prof uuid := t.usuario('Prof Do Clique', 'professor');
  primeira timestamptz; e text;
begin
  perform t.popular(a, colega, terceiro, prof);
  perform t.como(a);
  perform excluir_minha_conta();
  perform t.admin();
  select excluida_em into primeira from contas_excluidas where user_id = a;

  perform pg_sleep(0.05);
  perform t.como(a);
  e := t.erro('select excluir_minha_conta()');
  perform t.admin();

  assert e = 'ok', 'a segunda chamada não pode falhar: ' || e;
  assert (select excluida_em from contas_excluidas where user_id = a) = primeira, 'a data original se mantém';
  assert (select cardinality(matriculas_ids) from contas_excluidas where user_id = a) = 1,
    'a segunda chamada não pode esvaziar a lista de matrículas a devolver';
end $$;

-- ===========================================================================================================
-- 3. Recuperar: a conta volta ao que era (só as matrículas que estavam ativas), e só uma vez
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Quer Voltar');
  colega uuid := t.usuario('Colega Do Voltar');
  terceiro uuid := t.usuario('Terceiro Do Voltar');
  prof uuid := t.usuario('Prof Do Voltar', 'professor');
  ids jsonb; e text;
begin
  ids := t.popular(a, colega, terceiro, prof);
  perform t.como(a);
  perform excluir_minha_conta();
  perform recuperar_minha_conta();
  perform t.admin();

  assert (select excluida_em from profiles where id = a) is null, 'marca do perfil removida';
  assert (select count(*) from contas_excluidas where user_id = a) = 0, 'registro de exclusão removido';
  assert (select count(*) from matriculas where aluno_id = a and ativo and turma_id = (ids->>'turma')::uuid) = 1,
    'a matrícula que estava ativa volta';
  assert (select count(*) from matriculas where aluno_id = a and ativo and turma_id = (ids->>'turma_c')::uuid) = 0,
    'a matrícula que JÁ estava inativa antes de apagar continua inativa';
  assert (select full_name from profiles where id = a) = 'Quer Voltar', 'dados intactos';

  -- recuperar de novo (ou quem nunca apagou) não é permitido
  perform t.como(a);
  e := t.erro('select recuperar_minha_conta()');
  assert e = 'P0001:conta_nao_recuperavel', 'segunda recuperação: ' || e;
  perform t.como(colega);
  e := t.erro('select recuperar_minha_conta()');
  assert e = 'P0001:conta_nao_recuperavel', 'quem nunca apagou: ' || e;
  perform t.sem_login();
  e := t.erro('select recuperar_minha_conta()');
  assert e like '42501:%', 'sem login: ' || e;
  perform t.admin();

  -- depois de recuperar dá para apagar de novo, com data nova
  perform t.como(a);
  perform excluir_minha_conta();
  perform t.admin();
  assert (select count(*) from contas_excluidas where user_id = a and anonimizada_em is null) = 1, 'apagou de novo';
end $$;

-- ===========================================================================================================
-- 4. Prazo: no 29º dia ainda recupera; no 31º não (mesmo antes da rotina diária rodar)
-- ===========================================================================================================
do $$
declare
  cedo uuid := t.usuario('Recupera No Dia 29');
  tarde uuid := t.usuario('Perdeu O Prazo');
  e text;
begin
  perform t.como(cedo); perform excluir_minha_conta(); perform t.admin();
  perform t.como(tarde); perform excluir_minha_conta(); perform t.admin();
  perform t.envelhecer(cedo, 29);
  perform t.envelhecer(tarde, 31);

  perform t.como(cedo);
  e := t.erro('select recuperar_minha_conta()');
  assert e = 'ok', 'no 29º dia recupera: ' || e;
  perform t.como(tarde);
  e := t.erro('select recuperar_minha_conta()');
  perform t.admin();
  assert e = 'P0001:conta_nao_recuperavel', 'no 31º dia não recupera: ' || e;
  assert (select excluida_em from profiles where id = tarde) is not null, 'continua marcada';
end $$;

-- ===========================================================================================================
-- 5. Dia 30: a rotina diária só mexe em quem passou do prazo, e aí anonimiza tudo como na 0029
-- ===========================================================================================================
do $$
declare
  velho uuid := t.usuario('Venceu O Prazo');
  novo uuid := t.usuario('Apagou Ontem');
  colega uuid := t.usuario('Colega Do Prazo');
  terceiro uuid := t.usuario('Terceiro Do Prazo');
  prof uuid := t.usuario('Prof Do Prazo', 'professor');
  ids jsonb; r record; n int; quando timestamptz;
begin
  perform finalizar_contas_apagadas(); -- limpa as contas vencidas que os cenários anteriores deixaram, para contar só as deste
  ids := t.popular(velho, colega, terceiro, prof);
  perform t.como(velho); perform excluir_minha_conta(); perform t.admin();
  perform t.como(novo); perform excluir_minha_conta(); perform t.admin();
  perform t.envelhecer(velho, 31);
  perform t.envelhecer(novo, 1);

  n := finalizar_contas_apagadas();
  assert n = 1, 'só uma conta passou do prazo, mas processou ' || n;

  -- some o que é pessoal / de comunicação
  assert (select count(*) from mensagens_diretas where autor_id = velho) = 0, 'DMs';
  assert (select count(*) from conversas_diretas where id = (ids->>'conv_ac')::uuid) = 0, 'conversa com o colega';
  assert (select count(*) from chat_turma_mensagens where autor_id = velho) = 0, 'mensagens da turma';
  assert (select count(*) from chat_leituras where usuario_id = velho) = 0, 'leituras de chat';
  assert (select count(*) from matriculas where aluno_id = velho) = 0, 'matrículas';
  assert (select count(*) from avaliacoes where aluno_id = velho) = 0, 'avaliações';
  assert (select count(*) from graduacoes where aluno_id = velho) = 0, 'graduações';
  assert (select count(*) from conversas_diretas where id = (ids->>'conv_ct')::uuid) = 1, 'conversa colega-terceiro intacta';
  assert (select count(*) from mensagens_diretas where conversa_id = (ids->>'conv_ct')::uuid) = 2, 'mensagens colega-terceiro intactas';
  assert (select count(*) from matriculas where aluno_id = colega) = 1, 'matrícula do colega intacta';

  select * into r from profiles where id = velho;
  assert r.full_name = 'Conta excluída', 'nome anonimizado: ' || r.full_name;
  assert r.email is null and r.phone is null and r.avatar_url is null and r.cover_url is null, 'contato/fotos';
  assert r.birth_date is null and r.bio is null and r.instagram is null and r.cidade is null and r.data_entrada is null, 'resto pessoal';
  assert r.excluida_em is not null and r.role = 'aluno', 'continua marcada e com o mesmo papel';

  select * into r from auth.users where id = velho;
  assert r.email = 'excluida-' || velho || '@excluida.invalid', 'e-mail trocado: ' || coalesce(r.email, 'null');
  assert r.encrypted_password is null and r.phone is null and r.raw_user_meta_data = '{}'::jsonb, 'senha/telefone/metadados';
  assert r.banned_until = 'infinity', 'banida';
  assert (select count(*) from auth.identities where user_id = velho) = 0, 'identidades';
  assert (select count(*) from auth.sessions where user_id = velho) = 0, 'sessões';
  assert (select count(*) from auth.refresh_tokens where user_id = velho::text) = 0, 'refresh tokens';
  assert (select count(*) from auth.one_time_tokens where user_id = velho) = 0, 'tokens de uso único';
  assert (select count(*) from auth.mfa_factors where user_id = velho) = 0, 'MFA';
  assert (select count(*) from auth.flow_state where user_id = velho) = 0, 'estado de fluxo';

  -- o que fica
  assert (select count(*) from mensalidades where aluno_id = velho and status = 'pago') = 1, 'mensalidade paga continua';
  assert (select count(*) from presencas where aluno_id = velho) = 1, 'presença continua';
  select anonimizada_em into quando from contas_excluidas where user_id = velho;
  assert quando is not null, 'anonimização registrada';

  -- quem apagou ontem segue intocado e recuperável
  assert (select anonimizada_em from contas_excluidas where user_id = novo) is null, 'recente não foi anonimizada';
  assert (select full_name from profiles where id = novo) = 'Apagou Ontem', 'nome do recente intacto';
  assert (select banned_until from auth.users where id = novo) is null, 'recente não foi banida';

  -- rodar de novo não faz nada (nem muda a data da anonimização)
  assert finalizar_contas_apagadas() = 0, 'segunda rodada não tem o que fazer';
  assert (select anonimizada_em from contas_excluidas where user_id = velho) = quando, 'data da anonimização não muda';

  -- e depois da anonimização não há como recuperar
  perform t.como(velho);
  assert t.erro('select recuperar_minha_conta()') = 'P0001:conta_nao_recuperavel', 'anonimizada não recupera';
  perform t.admin();
end $$;

-- ===========================================================================================================
-- 6. Permissões: só quem está logado recupera; a rotina e a anonimização não são chamáveis pela API
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Curioso Das Funcoes');
begin
  assert has_function_privilege('authenticated', 'public.recuperar_minha_conta()', 'execute'), 'logado recupera';
  assert not has_function_privilege('anon', 'public.recuperar_minha_conta()', 'execute'), 'anon não recupera';
  assert not has_function_privilege('authenticated', 'public.finalizar_contas_apagadas()', 'execute'), 'logado não roda a rotina';
  assert not has_function_privilege('anon', 'public.finalizar_contas_apagadas()', 'execute'), 'anon não roda a rotina';
  assert not has_function_privilege('authenticated', 'public.anonimizar_conta(uuid)', 'execute'), 'logado não anonimiza';
  assert not has_function_privilege('anon', 'public.anonimizar_conta(uuid)', 'execute'), 'anon não anonimiza';
  assert has_function_privilege('authenticated', 'public.excluir_minha_conta()', 'execute'), 'logado exclui (0029 mantida)';
  assert not has_function_privilege('anon', 'public.excluir_minha_conta()', 'execute'), 'anon não exclui (0029 mantida)';

  perform t.como(a);
  assert t.erro('select finalizar_contas_apagadas()') like '42501:%', 'chamar a rotina pela API deve dar 42501';
  assert t.erro('select anonimizar_conta(''' || a || ''')') like '42501:%', 'anonimizar pela API deve dar 42501';
  perform t.admin();
  assert (select full_name from profiles where id = a) = 'Curioso Das Funcoes', 'nada foi anonimizado';
end $$;

-- ===========================================================================================================
-- 7. A marca de "apagada" segue protegida: ninguém a tira de si pela API; só recuperar_minha_conta() limpa
-- ===========================================================================================================
do $$
declare
  a uuid := t.usuario('Tenta Se Desmarcar');
  outro uuid := t.usuario('Tenta Se Marcar');
  e text;
begin
  perform t.como(a); perform excluir_minha_conta();

  e := t.erro('update profiles set excluida_em = null where id = ''' || a || '''');
  assert e like '42501:%', 'desmarcar pela API deve dar 42501, deu ' || e;
  perform t.admin();
  assert (select excluida_em from profiles where id = a) is not null, 'continua marcada';

  perform t.como(outro);
  e := t.erro('update profiles set excluida_em = now() where id = ''' || outro || '''');
  assert e like '42501:%', 'se marcar pela API deve dar 42501, deu ' || e;
  perform t.admin();

  -- depois de recuperar, também não dá para forjar a marca de novo
  perform t.como(a); perform recuperar_minha_conta();
  e := t.erro('update profiles set excluida_em = now() where id = ''' || a || '''');
  perform t.admin();
  assert e like '42501:%', 'forjar a marca depois de recuperar deve dar 42501, deu ' || e;
end $$;

-- ===========================================================================================================
-- 8. Aluno menor: o vínculo com o responsável fica durante os 30 dias e sai só no dia 30
-- ===========================================================================================================
do $$
declare
  resp uuid := t.usuario('Mae do Menor', 'responsavel');
  menor uuid := t.usuario('Menor Apagando', 'aluno_menor');
begin
  insert into responsaveis_alunos (responsavel_id, aluno_id) values (resp, menor);
  perform t.como(menor); perform excluir_minha_conta(); perform t.admin();
  assert (select count(*) from responsaveis_alunos where aluno_id = menor) = 1, 'vínculo continua enquanto dá para recuperar';

  perform t.envelhecer(menor, 31);
  perform finalizar_contas_apagadas();
  assert (select count(*) from responsaveis_alunos where aluno_id = menor) = 0, 'vínculo sai no dia 30';
  assert (select full_name from profiles where id = resp) = 'Mae do Menor', 'responsável intacto';
  assert (select banned_until from auth.users where id = resp) is null, 'responsável não foi banido';
end $$;

-- ===========================================================================================================
-- 9. Cobrança: conta apagada (mesmo na janela de 30 dias) não ganha mensalidade nova; ao recuperar volta a ganhar
-- ===========================================================================================================
do $$
declare
  apagada uuid := t.usuario('Apagada Sem Cobranca');
  ativa uuid := t.usuario('Segue Cobrada');
  mes_atual date := date_trunc('month', current_date)::date;
  antigo date := date_trunc('month', current_date - interval '2 months')::date;
begin
  insert into mensalidades (aluno_id, mes_referencia, valor, status, data_pagamento) values
    (apagada, antigo, 100, 'pago', current_date), (ativa, antigo, 100, 'pago', current_date);
  perform t.como(apagada); perform excluir_minha_conta(); perform t.admin();

  perform gerar_mensalidades_mensal();
  assert (select count(*) from mensalidades where aluno_id = ativa and mes_referencia = mes_atual) = 1, 'ativa ganha';
  assert (select count(*) from mensalidades where aluno_id = apagada and mes_referencia = mes_atual) = 0, 'apagada NÃO ganha';

  perform t.como(apagada); perform recuperar_minha_conta(); perform t.admin();
  perform gerar_mensalidades_mensal();
  assert (select count(*) from mensalidades where aluno_id = apagada and mes_referencia = mes_atual) = 1, 'recuperada volta a ganhar';
end $$;

-- ===========================================================================================================
-- 10. Bloqueios e tabela temporária (search_path) continuam valendo nas funções novas
-- ===========================================================================================================
do $$
declare
  devedor uuid := t.usuario('Devedor Esperto Dois');
  fantasma uuid := t.usuario('Fantasma Esperto');
  e text;
begin
  insert into mensalidades (aluno_id, mes_referencia, valor, status) values (devedor, date_trunc('month', current_date)::date, 100, 'pendente');
  perform t.como(devedor);
  assert t.erro('select excluir_minha_conta()') = 'P0001:conta_nao_pode_ser_excluida:mensalidade_aberta', 'dívida bloqueia';
  perform t.admin();
  assert (select count(*) from contas_excluidas where user_id = devedor) = 0, 'nada foi registrado';
  assert (select count(*) from matriculas where aluno_id = devedor and not ativo) = 0, 'nada foi desativado';

  -- a pessoa apagada forja, numa tabela temporária com o mesmo nome, um registro de ontem para "recuperar" depois do prazo
  perform t.como(fantasma); perform excluir_minha_conta(); perform t.admin();
  perform t.envelhecer(fantasma, 31);
  perform t.como(fantasma);
  execute 'create temp table contas_excluidas (user_id uuid, excluida_em timestamptz, anonimizada_em timestamptz, matriculas_ids uuid[])';
  -- com uma linha falsa e recente: se a função consultasse a tabela temporária, ela acharia que a conta é de ontem
  execute format('insert into pg_temp.contas_excluidas values (%L, now(), null, ''{}'')', fantasma);
  e := t.erro('select recuperar_minha_conta()');
  execute 'drop table pg_temp.contas_excluidas';
  perform t.admin();
  assert e = 'P0001:conta_nao_recuperavel', 'tabela temporária burlou o prazo: ' || e;
  assert (select excluida_em from profiles where id = fantasma) is not null, 'continua marcada';
end $$;
