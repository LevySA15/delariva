# Excluir minha conta — plano de implementação

> **Para quem executar:** use superpowers:executing-plans (tudo na mesma sessão) ou superpowers:subagent-driven-development. Os passos usam caixas `- [ ]`.

**Objetivo:** a pessoa exclui a própria conta dentro do app (Perfil), com uma página pública `/excluir-conta` para a Play Store, sem apagar o financeiro da academia.

**Arquitetura:** a exclusão é anonimização feita por uma função SQL `security definer` (migration `0029`); o servidor Next confere senha e palavra de confirmação, apaga as fotos e chama a função. Regras puras (texto de confirmação, mensagens de bloqueio, caminhos das fotos) ficam em `lib/exclusao.ts`, testadas com vitest. O SQL é testado num Postgres 16 descartável.

**Stack:** Next 16 (App Router, server actions, `useActionState`), Supabase (Postgres/Auth/Storage), vitest 3, Postgres 16 local (`/usr/lib/postgresql/16/bin`).

**Spec:** `docs/superpowers/specs/2026-12-15-excluir-conta-design.md` (ler antes; manda em caso de dúvida).

## Restrições globais

- Textos para pessoas em **português do Brasil, com acentos**. Código e identificadores no padrão do projeto (português sem acento).
- A migration é a **`0029`** (a `0028` é do PR #13, ainda aberto). Não depende da 0028; depende da 0027 só para os testes carregarem tudo.
- **Nenhuma migration é aplicada em produção** sem ordem do Levy. A única coisa permitida em produção é a prova **sem efeito** da Tarefa 5 (`do $t$ ... raise exception`, tudo desfeito).
- Node 20 (vitest 3). Build/dev/testes pesados sempre com `systemd-run --user --scope -p MemoryMax=3G -p MemorySwapMax=0 <comando>` (PC de 8 GB).
- Next 16 muda APIs: antes de usar algo que o projeto ainda não usa, ler `node_modules/next/dist/docs/`. Aqui só se reaproveitam padrões já existentes (`useActionState`, `redirect`, `trocarSenha`).
- Git: só dentro deste worktree. Empurrar com `git push git@github.com:LevySA15/delariva.git HEAD:feat/excluir-conta`. Mensagens de commit terminam com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Não criar contas nem trocar senhas em produção; não mesclar o PR.

## Foco da revisão (o que o spec implica e nenhum caminho feliz exercita)

1. **Quem tem mensagens e conversas** (FKs `NOT NULL`/`no action`): excluir não pode falhar, e as conversas dos outros com terceiros ficam intactas. → teste SQL 1.
2. **Cobrança nova todo dia 1º** para conta excluída (`gerar_mensalidades_mensal`), mantendo as permissões da 0025. → teste SQL 5.
3. **Chamar duas vezes** (duplo clique, reenvio): a segunda não falha nem duplica `contas_excluidas`. → teste SQL 4.
4. **Uma pessoa mexendo em outra** ou sem login; `anon`; ler/escrever `contas_excluidas` pela API. → testes SQL 3 e 7.
5. **Confirmação digitada no celular** ("excluir ", minúscula) deve valer; **código de bloqueio desconhecido** vindo do banco deve BLOQUEAR (nunca liberar). → Tarefa 1.

---

### Tarefa 1: Regras puras (`lib/exclusao.ts`)

**Arquivos:** criar `lib/exclusao.ts` e `lib/exclusao.test.ts`.

**Interfaces — produz:**
- `PALAVRA_DE_CONFIRMACAO = "EXCLUIR"`
- `confirmacaoValida(texto: unknown): boolean`
- `type MotivoDeBloqueio = "equipe" | "dependentes" | "mensalidade_aberta" | "desconhecido"`
- `interpretarMotivo(valor: unknown): MotivoDeBloqueio | null`
- `mensagemDeBloqueio(motivo: MotivoDeBloqueio): string`
- `caminhosDasFotos(userId: string, nomes: readonly string[]): string[]`
- `MENSAGEM_ERRO_PREFIXO = "conta_nao_pode_ser_excluida:"` (o texto que a função SQL usa na exceção) e `motivoDoErro(mensagem: string | undefined): MotivoDeBloqueio | null` (lê o código depois do prefixo).

- [ ] **Passo 1: testes que falham** em `lib/exclusao.test.ts`:
  - `confirmacaoValida`: `"EXCLUIR"`, `"excluir"`, `"  Excluir  "` → `true`; `""`, `"EXCLUI"`, `"EXCLUIR TUDO"`, `null`, `undefined`, `42` → `false`.
  - `interpretarMotivo`: `null`, `undefined`, `""` → `null`; `"equipe"`, `"dependentes"`, `"mensalidade_aberta"` → eles mesmos; `"qualquer-coisa"` e `42` → `"desconhecido"` (falha para o lado seguro: bloqueia).
  - `mensagemDeBloqueio` devolve texto não vazio, com acento correto, para os 4 motivos; o de `mensalidade_aberta` cita "mensalidade" e "academia"; o de `equipe` cita "academia".
  - `caminhosDasFotos("u1", ["avatar.png", "cover.jpg", "../x", "a/b", "", ".", ".."])` → `["u1/avatar.png", "u1/cover.jpg"]` (nunca sai da pasta da pessoa).
  - `motivoDoErro("conta_nao_pode_ser_excluida:mensalidade_aberta")` → `"mensalidade_aberta"`; `"conta_nao_pode_ser_excluida:xyz"` → `"desconhecido"`; `"outro erro"` e `undefined` → `null`.
- [ ] **Passo 2:** `npx vitest run lib/exclusao.test.ts` → falha (módulo não existe).
- [ ] **Passo 3:** implementar `lib/exclusao.ts` (sem Supabase nem Next; mesmo estilo de `lib/senha.ts`). Textos de bloqueio, exatamente:
  - `equipe`: "Contas de professor e de dono são encerradas pela academia. Fale com a academia para pedir a exclusão."
  - `dependentes`: "Sua conta está ligada a um aluno menor. Peça à academia para desvincular o dependente antes de excluir a conta."
  - `mensalidade_aberta`: "Você tem mensalidade em aberto. Pague ou peça à academia para cancelar a cobrança; depois a exclusão fica liberada."
  - `desconhecido`: "Não foi possível liberar a exclusão agora. Fale com a academia."
- [ ] **Passo 4:** `npx vitest run lib/exclusao.test.ts` → passa; `npx vitest run` → tudo verde.
- [ ] **Passo 5:** commit `feat: regras puras da exclusão de conta`.

---

### Tarefa 2: Migration `0029` e testes SQL

**Arquivos:**
- criar `supabase/migrations/0029_excluir_conta.sql`
- criar `supabase/testes/montar.sh` (sobe um Postgres 16 descartável, carrega `stubs.sql`, depois as migrations em ordem, tirando as linhas `create extension ... pg_net|pg_cron`; porta e pasta por variável de ambiente; sob o teto de memória; desliga ao terminar com `trap`)
- criar `supabase/testes/stubs.sql` (o mínimo do Supabase: papéis `anon`, `authenticated`, `service_role`; schemas `auth`, `storage`, `vault`, `cron`, `net`, `extensions`; `auth.uid()`; tabelas `auth.users/identities/sessions/refresh_tokens/one_time_tokens/mfa_factors/flow_state` com as colunas listadas no spec/produção; `storage.buckets/objects/foldername`; `vault.decrypted_secrets`; `cron.schedule`, `net.http_post`; publicação `supabase_realtime`)
- criar `supabase/testes/excluir-conta.test.sql` (asserts em `do $$ ... assert ... $$`; `psql -v ON_ERROR_STOP=1`)

**Interfaces — produz (SQL):**
- tabela `public.contas_excluidas (user_id uuid primary key references auth.users(id) on delete cascade, excluida_em timestamptz not null default now())`, RLS ligado, **sem políticas**, `revoke all` de `anon, authenticated`.
- `public.motivo_bloqueio_exclusao() returns text` — `stable security definer set search_path = public`; devolve `'equipe'` (papel dono/professor), `'dependentes'` (responsável com linha em `responsaveis_alunos`), `'mensalidade_aberta'` (`mensalidades.status <> 'pago'`), ou `null`, nesta ordem; sem `auth.uid()` → exceção `42501`. Execute só para `authenticated`.
- `public.excluir_minha_conta() returns void` — `security definer set search_path = public`; chama o bloqueio e, se houver motivo, `raise exception 'conta_nao_pode_ser_excluida:<motivo>' using errcode = 'P0001'` sem mexer em nada; senão executa os itens 2–5 do spec, na ordem: DMs (mensagens e conversas), mensagens de turma e avisos que a pessoa escreveu, `chat_leituras`, `matriculas`, `lista_espera`, `responsaveis_alunos` (nas duas pontas), `turma_professores`, `push_tokens`, `avaliacoes` e depois `graduacoes` (a avaliação aponta para a graduação), anonimização de `profiles`, fechamento do acesso em `auth.*` (`users`: e-mail `'excluida-' || id || '@excluida.invalid'`, `encrypted_password = null`, `phone`/`phone_change`/`email_change` limpos, `raw_user_meta_data = '{}'`, `banned_until = 'infinity'`; apagar `identities`, `sessions`, `refresh_tokens` (`user_id` é texto), `one_time_tokens`, `mfa_factors`, `flow_state` da pessoa), e `insert into contas_excluidas ... on conflict do nothing`. Execute só para `authenticated`; segunda chamada não falha.
- `create or replace function gerar_mensalidades_mensal()` com o **mesmo corpo da 0021** mais `and not exists (select 1 from contas_excluidas c where c.user_id = m.aluno_id)` na consulta; **não** mexer em permissões (a 0025 permanece).
- Depois de criar as funções novas: `revoke all on function ... from public, anon;` e `grant execute ... to authenticated;` (o Supabase concede a `anon` por padrão; ver 0025).

- [ ] **Passo 1:** escrever `stubs.sql` e `montar.sh`; rodar `systemd-run --user --scope -p MemoryMax=1G -p MemorySwapMax=0 bash supabase/testes/montar.sh` **só com as migrations 0001–0027** e confirmar que carregam sem erro (corrigir os stubs, não as migrations antigas). Esperado: termina com "banco pronto" e exit 0.
- [ ] **Passo 2:** escrever `excluir-conta.test.sql` (falha, pois a 0029 não existe), cada cenário com dados próprios e papel simulado por `set local role authenticated` + `set_config('request.jwt.claims', json_build_object('sub', <id>, 'role', 'authenticated')::text, true)`:
  1. **Aluno completo:** com mensagem no chat da turma, DM com um colega e DM do colega com um terceiro, matrícula, lista de espera, push token, graduação com avaliação, presença e uma mensalidade `pago`. Após excluir: as mensagens/conversas dele sumiram e a conversa colega↔terceiro continua com todas as mensagens; `profiles` tem `full_name = 'Conta excluída'` e e-mail/telefone/foto/capa/nascimento/bio/Instagram/cidade/data de entrada nulos, `role` e `desconto_percentual` intactos; `auth.users` com e-mail `excluida-...@excluida.invalid`, `banned_until = 'infinity'`, `raw_user_meta_data = '{}'`; sem `identities` e sem `sessions`; **a mensalidade e a presença continuam**; uma linha em `contas_excluidas`.
  2. **Bloqueios** (e que nada mudou depois da recusa — o nome continua o original): dono e professor → `equipe`; responsável com dependente → `dependentes`; aluno com mensalidade `pendente`, e outro com `atrasado` → `mensalidade_aberta`; `excluir_minha_conta()` levanta `P0001` com o prefixo `conta_nao_pode_ser_excluida:`; sem bloqueio, `motivo_bloqueio_exclusao()` devolve `null`.
  3. **Isolamento:** sem `sub` nas claims → ambas as funções levantam `42501`; `has_function_privilege('anon', ...)` é `false` para as duas e `true` para `authenticated`; excluir a conta A deixa a conta B (perfil, matrícula, mensagens) intacta.
  4. **Duas vezes seguidas:** a segunda chamada não levanta erro e `contas_excluidas` continua com 1 linha dessa pessoa.
  5. **Gerador:** aluno com histórico de mensalidade recorrente de meses anteriores e conta excluída (sem pendência, ver nota) **não** ganha mensalidade do mês ao rodar `gerar_mensalidades_mensal()`; outro aluno ativo ganha; `has_function_privilege` de `anon` e `authenticated` continua `false` e o de `service_role` `true` (a 0025 se mantém). *Nota:* para ter conta excluída com histórico, a mensalidade antiga é `pago`.
  6. **Menor:** `aluno_menor` excluído tem as linhas de `responsaveis_alunos` removidas; o responsável (outra conta) continua existindo e sem mexer em nada seu.
  7. **Adulteração:** como `authenticated`, `select`/`insert`/`update`/`delete` em `contas_excluidas` levantam `42501` (permission denied).
- [ ] **Passo 3:** rodar o harness com a 0029 ausente → os testes falham (função não existe).
- [ ] **Passo 4:** escrever a `0029_excluir_conta.sql` conforme as Interfaces; cabeçalho de comentário no estilo das outras migrations (por quê, o que muda, o que NÃO muda).
- [ ] **Passo 5:** rodar o harness completo (0001–0029 + testes) → todos os asserts passam, exit 0. Rodar de novo do zero para garantir que não depende de resíduo.
- [ ] **Passo 6:** commit `feat(banco): migration 0029 exclui a conta por anonimização` (migration + `supabase/testes/`).

---

### Tarefa 3: Página pública `/excluir-conta`, rota aberta e política

**Arquivos:** modificar `lib/redirecionamento.ts` (regex `PAGINAS_ABERTAS` ganha `excluir-conta`) e `lib/redirecionamento.test.ts`; modificar `lib/legal/tipos.ts` (`slug` aceita `"excluir-conta"`); criar `lib/legal/exclusao.ts`; criar `app/(legal)/excluir-conta/page.tsx`; modificar `app/(legal)/layout.tsx` (link "Excluir conta" no `nav`), `lib/legal/privacidade.ts` (seção `direitos`, ver abaixo), `lib/legal/versao.ts` (`VERSAO_LEGAL = "2026-12-15"`), `lib/legal/legal.test.ts`.

**Interfaces — produz:** `paginaDeExclusao(academia: DadosDaAcademia = ACADEMIA): Documento` com `slug: "excluir-conta"`, título "Excluir minha conta", seções com ids `como-pedir`, `o-que-apagamos`, `o-que-mantemos`, `quando-nao-da`, `contato` (este último com `blocoDeContato(academia)`).

- [ ] **Passo 1: testes que falham.**
  - `redirecionamento.test.ts`: `/excluir-conta` e `/excluir-conta/` → `"aberta"`; `/excluir-conta-x` e `/excluirconta` → `"privada"`.
  - `legal.test.ts`: `paginaDeExclusao` entra na lista `DOCUMENTOS` (os testes genéricos de estrutura e de "sem marcador de preenchimento" passam a valer para ela); novo bloco: o texto cita "Perfil" e "Excluir minha conta" e `EXCLUIR`; cita que **mensalidades** e **registros financeiros** ficam; cita os três casos bloqueados (equipe, dependentes, mensalidade em aberto); a política de privacidade cita "Excluir minha conta" na seção `direitos` e **não** diz mais que a exclusão se pede só "com a academia"; `VERSAO_LEGAL` é `"2026-12-15"`.
- [ ] **Passo 2:** `npx vitest run` → falha nos novos.
- [ ] **Passo 3:** implementar. Conteúdo da página: *Como pedir* (entrar no app → Perfil → "Excluir minha conta" → senha atual + digitar EXCLUIR; sem estar logado não há como excluir pela página, só entrando); *O que apagamos* (mensagens e conversas, matrículas e lista de espera, avaliações e graduações, fotos, e os dados de contato, nome, nascimento e e-mail são anonimizados e o acesso é encerrado); *O que mantemos* (mensalidades e pagamentos, sem identificar você, pelo prazo legal; lista de presença das aulas, sem nome); *Quando não dá* (os três casos, com o que fazer em cada um); *Contato*. Na política, trocar na seção `direitos` a frase "ou para pedir a exclusão da conta, fale com a academia" por: a exclusão se faz no app (Perfil → Excluir minha conta) ou pela página `/excluir-conta`, e quem não puder (equipe, responsável de menor, mensalidade em aberto) fala com a academia.
- [ ] **Passo 4:** `npx vitest run` → tudo verde. Subir o `next dev` (teto de memória) e conferir no Chromium do Playwright (`~/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome --headless=new --no-sandbox`, script CDP em Node 22 fora do projeto) que `/excluir-conta` responde 200 **sem login** e mostra o título e os cinco blocos; que `/termos` e `/privacidade` seguem abrindo e a política mostra a nova versão.
- [ ] **Passo 5:** commit `feat: página pública /excluir-conta e política atualizada`.

---

### Tarefa 4: Seção no Perfil, ação do servidor e aviso no login

**Arquivos:** criar `app/(app)/perfil/excluir-conta-form.tsx` (cliente); modificar `app/(app)/perfil/actions.ts`, `app/(app)/perfil/page.tsx`, `lib/supabase/database.types.ts` (em `Functions`: `motivo_bloqueio_exclusao: { Args: Record<string, never>; Returns: string | null }` e `excluir_minha_conta: { Args: Record<string, never>; Returns: undefined }`), `app/(auth)/login/login-form.tsx`.

**Interfaces — consome:** tudo de `lib/exclusao.ts` (Tarefa 1); `ProfileFormState` e o padrão de `trocarSenha`.

**Interfaces — produz:** `excluirConta(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState>` (campos `atual` e `confirmacao`); componente de servidor `ExcluirContaSecao` em `page.tsx` e `ExcluirContaForm` (cliente, sem props).

- [ ] **Passo 1:** ordem do `excluirConta` (um `return { error }` por falha, mensagens em português): (1) `confirmacaoValida(confirmacao)` senão "Digite EXCLUIR para confirmar."; (2) `getUser()` com e-mail, senão "Sessão expirada. Faça login novamente."; (3) `rpc("motivo_bloqueio_exclusao")`: erro → mensagem genérica de `mensagemDeErroDeSenha(undefined)`; código → `mensagemDeBloqueio(interpretarMotivo(código))`; (4) `signInWithPassword` com a senha atual, errada → "Senha atual incorreta."; (5) `storage.from("avatars").list(user.id)` e `.remove(caminhosDasFotos(user.id, nomes))`; **se listar ou remover falhar, parar** com "Não foi possível apagar suas fotos. Tente novamente."; (6) `rpc("excluir_minha_conta")`: erro → se `motivoDoErro(error.message)` mapear bloqueio, usar `mensagemDeBloqueio`; senão a mensagem genérica; (7) `await supabase.auth.signOut()` (ignorar erro) e `redirect("/login?conta=excluida")` **fora de qualquer try/catch**.
- [ ] **Passo 2:** `ExcluirContaSecao` (servidor, no fim de `PerfilPage`, depois de `<SenhaForm />`): chama `motivo_bloqueio_exclusao`; se **deu erro** (ex.: 0029 ainda não aplicada), **não mostra nada** (não oferece o que não funciona); se há código, mostra o card "Excluir minha conta" com `mensagemDeBloqueio(...)` e um link para `/excluir-conta`, **sem botão**; se `null`, mostra `ExcluirContaForm`. O formulário usa o mesmo visual de `SenhaForm`, texto curto do que apaga/mantém (com link para `/excluir-conta`), campos "Senha atual" e "Digite EXCLUIR para confirmar", e botão vermelho "Excluir minha conta definitivamente" (`pending` → "Excluindo...").
- [ ] **Passo 3:** `login-form.tsx`: quando a URL traz `conta=excluida`, mostrar acima do formulário "Sua conta foi excluída e seus dados pessoais foram apagados." (`useSearchParams` já é usado ali; seguir o padrão do arquivo).
- [ ] **Passo 4: verificação.** `npx tsc --noEmit` (rodar `next build` antes para gerar os tipos de rota), `npx eslint`, `npx vitest run`, `next build`. Depois, com uma página temporária `app/cadastro-harness/page.tsx` (o proxy libera rotas `/cadastro*`; **não commitar**, apagar e remover `.next/dev` ao final) renderizando `ExcluirContaForm` e o card bloqueado, conferir no Chromium: o botão só aparece no estado liberado; enviar `confirmacao` errada mostra "Digite EXCLUIR para confirmar."; sem sessão mostra "Sessão expirada. Faça login novamente."; `/login?conta=excluida` mostra o aviso.
- [ ] **Passo 5:** commit `feat: Excluir minha conta no Perfil`.

---

### Tarefa 5: Prova em produção sem efeito, fechamento e PR

- [ ] **Passo 1:** montar fora do repositório (`$CLAUDE_JOB_DIR/tmp`) um bloco `do $t$ begin <texto inteiro da 0029> <cenário mínimo: criar um aluno em auth.users, uma turma, mensagem, DM, mensalidade paga, push token; simular o papel com set_config + set local role authenticated; chamar excluir_minha_conta(); checar anonimização, mensagens apagadas, mensalidade mantida, contas_excluidas, conta banida; checar que o dono e as permissões de gerar_mensalidades_mensal continuam; rodar a segunda chamada> raise exception 'PROVA_OK ...'; end $t$;` e enviar por `mcp__claude_ai_Supabase__execute_sql` (projeto `jupyguvoddqiytvvoyuf`). Esperado: o erro devolvido começa com `PROVA_OK`. Depois conferir por leitura que **nada ficou**: `contas_excluidas` inexistente, 1 perfil, 0 turmas, `gerar_mensalidades_mensal` com o corpo antigo.
- [ ] **Passo 2:** `npx vitest run`, `next build` e `npx eslint` limpos; `git status` sem arquivos soltos (harness temporário apagado, `.next/dev` removido).
- [ ] **Passo 3:** empurrar a branch e abrir o PR **sem mesclar**; corpo em português: o que muda, a ordem de aplicação (**0027 → 0028 → 0029**, a 0029 não depende da 0028), o que foi e o que **não** foi testado (cadastro/exclusão reais com e-mail e senha de verdade, fotos no storage real, WebView Android), as escolhas marcadas como "minha escolha" no spec, e o que ainda falta do Levy (e-mail de privacidade, decidir os casos bloqueados). Terminar com a linha de atribuição do Claude Code.
- [ ] **Passo 4:** atualizar a memória do projeto (`project-delariva-platform.md`) com o PR, a regra de bloqueio, a tabela `contas_excluidas` e o que ficou pendente.
