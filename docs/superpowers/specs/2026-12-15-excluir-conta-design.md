# Excluir minha conta (dentro do app) — design

Data: 2026-12-15. Aprovado pelo Levy em 15/12/2026 ("pode ir") a partir de uma proposta curta; as escolhas marcadas
como **[minha escolha]** são decisões minhas dentro do que foi aprovado e podem ser trocadas.

## Por quê

A Play Store exige que todo app com cadastro ofereça a exclusão da conta **dentro do app** e um **link na web** que
explique como pedir. Hoje a política de privacidade manda a pessoa pedir a exclusão "pelos canais de contato", o que
não basta para a loja nem para a LGPD (art. 18, direito de eliminação). É o item que falta antes de publicar o app.

## O que NÃO dá para fazer: `delete from auth.users`

Verificado no banco de produção (`pg_constraint`):

- `chat_turma_mensagens.autor_id`, `mural_avisos.autor_id`, `mensagens_diretas.autor_id` e `avaliacoes.professor_id`
  são `NOT NULL` e `no action`: apagar o usuário **falha** para quem tem mensagens.
- `mensalidades.aluno_id` é `on delete cascade`: apagar o usuário **apaga o financeiro da academia** (a política já
  diz que registros financeiros ficam pelo prazo legal).

Por isso a exclusão é **anonimização + remoção do acesso**, e a linha do perfil e a do `auth.users` continuam existindo.

## O que a exclusão faz

Função `excluir_minha_conta()` (migration `0029`, `security definer`, só `authenticated`, sempre sobre `auth.uid()`):

1. **Recusa** se houver motivo de bloqueio (ver abaixo), sem alterar nada.
2. **Apaga** o que é pessoal ou de comunicação: mensagens do chat da turma e do mural que a pessoa escreveu, todas as
   conversas diretas dela (as duas pontas, é inerente a uma conversa de dois), leituras de chat, matrículas, lista de
   espera, vínculos de responsável (nas duas pontas), vínculo como instrutor de turma, tokens de push, **graduações e
   avaliações sobre a pessoa** [minha escolha: têm texto livre que pode citar o nome].
3. **Anonimiza** `profiles`: nome vira "Conta excluída"; e-mail, telefone, foto, capa, nascimento, bio, Instagram,
   cidade e data de entrada ficam nulos. `role`, `desconto_percentual`, `dia_vencimento` e `recebe_pagamento` não
   mudam (o gatilho `profiles_proteger_colunas` os protege e não são dado pessoal).
4. **Fecha o acesso** em `auth.users`: e-mail trocado por `excluida-<id>@excluida.invalid`, telefone e metadados
   apagados, senha invalidada, `banned_until = infinity`; apaga `auth.identities` (guarda o e-mail), `auth.sessions`,
   `auth.refresh_tokens` e `auth.one_time_tokens` da pessoa.
5. **Registra** a exclusão em `contas_excluidas (user_id, excluida_em)`: tabela nova, com RLS ligado e **nenhuma
   política** (só as funções `security definer` leem e escrevem). Não pode ser uma coluna de `profiles`, porque
   `profiles_update` deixa cada pessoa alterar a própria linha e ela poderia se "marcar" como excluída.
6. **Mantém**: `mensalidades` (financeiro, sem nome) e `presencas` (a lista de chamada das aulas passadas continua
   coerente, agora com "Conta excluída").

### Efeito colateral que a 0029 também corrige

`gerar_mensalidades_mensal()` (cron do dia 1º, 0021) clona a última mensalidade de **qualquer** perfil com histórico,
sem olhar matrícula nem situação da conta. Sem ajuste, uma conta excluída ganharia uma cobrança nova todo mês. A 0029
recria a função (`create or replace`, mesmo corpo de produção, conferido em 15/12/2026) com um filtro
`not exists (select 1 from contas_excluidas ...)`. `create or replace` mantém as permissões da 0025 (só postgres e
service_role); o teste confere isso com `has_function_privilege`.

## Quando é bloqueada (`motivo_bloqueio_exclusao()`)

Devolve um código (ou nulo); a mesma função é usada pela tela (para explicar antes de pedir senha) e por
`excluir_minha_conta()` (para recusar de verdade). Códigos, nesta ordem:

| Código | Quando | Por quê |
|---|---|---|
| `equipe` | papel `dono` ou `professor` | **[minha escolha]** a equipe tem conteúdo e vínculos que a academia precisa reatribuir (avaliações, turmas, pagamentos); falam com o contato |
| `dependentes` | `responsavel` com aluno menor vinculado | **[minha escolha]** o menor ficaria sem responsável no sistema |
| `mensalidade_aberta` | qualquer mensalidade com `status <> 'pago'` (`pendente` ou `atrasado`, inclusive avulsa) | **[minha escolha]** apagar a pessoa não pode apagar uma dívida da academia. Consequência assumida: como a mensalidade do mês nasce `pendente` no dia 1º, quem quer sair no meio do mês precisa pagar ou pedir à academia que cancele a cobrança; a tela diz isso |

Aluno menor **pode** excluir a própria conta **[minha escolha]**: a exclusão só remove dado dele, e os vínculos com o
responsável saem junto.

## Tela e fluxo

- **Perfil**: seção "Excluir minha conta" (abaixo de "Trocar senha"). Se `motivo_bloqueio_exclusao()` devolver
  código, mostra o motivo em texto simples e **sem botão**. Se não, mostra o que será apagado/mantido e pede
  **senha atual** + digitar **EXCLUIR**.
- **Ação do servidor** `excluirConta` (padrão de `trocarSenha`): confere o texto "EXCLUIR" e a senha atual
  (`signInWithPassword`); repete a checagem de bloqueio; **apaga as fotos** do bucket `avatars` (pasta `<id>/`, a
  política `avatars_owner_delete` já permite) **antes** da função SQL, e se não conseguir apagar, para sem excluir;
  chama `excluir_minha_conta()`; encerra a sessão local; redireciona para `/login?conta=excluida`, que mostra um
  aviso curto.
- **Página pública `/excluir-conta`** (rota "aberta", sem login; é o link da Play Store): explica o passo a passo
  (Perfil → Excluir minha conta), o que apaga, o que mantém e por quê, os casos bloqueados e o contato.
- **Política de privacidade**: seção de direitos passa a dizer que a exclusão se faz no app; `VERSAO_LEGAL` sobe
  para `2026-12-15`.

## Fora do escopo (não vou fazer)

- Responsável excluir a conta de um dependente; a academia (dono) excluir contas de outras pessoas; "desfazer".
- Aviso por e-mail de "sua conta foi excluída" (não há e-mail transacional próprio além do Auth).
- Apagar `notificacoes_enviadas` antigas (têm o id, não o nome, e são da academia).
- Mexer no gateway Pix, iOS, domínio ou loja.

## Riscos e como foi tratado

- **A migration mexe em tabelas internas do Auth** (`auth.users`, `auth.identities`, ...). Testada num Postgres 16
  descartável com *stubs* e, **sem efeito**, no banco de produção dentro de `do $t$ ... raise exception` (tudo
  desfeito), como na 0026. Só o Levy manda aplicar.
- **Irreversível** para quem exclui: por isso senha atual + palavra EXCLUIR + texto claro.
- **Compatibilidade**: o app novo chama funções que só existem depois da 0029. Sem a migration a tela mostra um
  erro genérico ao consultar o bloqueio e **não** mostra o botão (não oferece o que não funciona).
