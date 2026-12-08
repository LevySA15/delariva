# Alunos em risco + fuso horário — plano de implementação

> **Para quem executa:** usar superpowers:executing-plans (ou subagent-driven-development). Passos com `- [ ]`.

**Goal:** lista "Alunos em risco" com lembrete por push, e fuso de Brasília nos lembretes e na data de hoje.

**Architecture:** regra pura em `lib/risco.ts` (testada com vitest), leitura em `lib/queries/risco.ts`, tela
em `app/(app)/aulas/em-risco`, ação do lembrete insere em `notificacoes_enviadas` (o gatilho existente envia o
push). Datas em `lib/datas.ts`. Migration 0024 só corrige os crons.

**Tech Stack:** Next 16 (App Router, Server Actions), Supabase, Tailwind, vitest (novo).

**Spec:** `docs/superpowers/specs/2026-12-08-alunos-em-risco-design.md`

## Global Constraints

- Texto da interface em português do Brasil. Fuso `America/Sao_Paulo`.
- Padrão 14 dias; `?dias=` aceito de 7 a 90; crítico a partir de 2× o limite; janela de presenças 120 dias.
- Lembrete: só dono; bloqueio de 3 dias por aluno; `tipo = 'ausencia'`; nunca em massa.
- Seguir o AGENTS.md: `searchParams` é `Promise`; não usar APIs do Next de memória.

## Review Focus

1. Ninguém registrou chamada / recesso → quase todos em risco: a tela avisa (≥ 60% e ≥ 5 alunos ativos).
2. Aluno em duas turmas, presença em qualquer uma tira do risco; aparece uma vez só.
3. Aluno novo (matrícula recente, nunca veio) não é alertado antes do limite.
4. `?dias=abc`, `0`, `1000` → cai no padrão ou nos limites 7–90.
5. Clique duplo / segundo lembrete em menos de 3 dias não envia de novo.

---

### Task 1: vitest e datas de Brasília

**Files:** Create `lib/datas.ts`, `lib/datas.test.ts`, `vitest.config.ts`; Modify `package.json` (script `test`,
devDependency `vitest`), `lib/queries/turmas.ts:6-9` (`todayISO` passa a delegar).

**Interfaces — Produces:**
`hojeISO(agora?: Date): string` (data `YYYY-MM-DD` em America/Sao_Paulo) ·
`diasEntre(deISO: string, ateISO: string): number` · `somarDias(iso: string, dias: number): string`.

- [ ] Instalar `vitest` como devDependency e criar `vitest.config.ts` (ambiente node, alias `@` → raiz).
- [ ] Testes em `lib/datas.test.ts`: `hojeISO(new Date("2026-12-09T01:30:00Z")) === "2026-12-08"`;
  `hojeISO(new Date("2026-12-08T12:00:00Z")) === "2026-12-08"`; `diasEntre("2026-12-01","2026-12-08") === 7`;
  `diasEntre("2028-02-28","2028-03-01") === 2`; `somarDias("2026-12-31", 1) === "2027-01-01"`;
  `somarDias("2026-03-01", -1) === "2026-02-28"`.
- [ ] Rodar `npx vitest run lib/datas.test.ts` → falha (módulo não existe).
- [ ] Implementar com `Intl.DateTimeFormat("en-CA", { timeZone })` e `Date.UTC` (sem depender do fuso do servidor).
- [ ] Rodar → passa. Trocar o corpo de `todayISO()` em `lib/queries/turmas.ts` por `return hojeISO();`.
- [ ] Commit `feat: datas em fuso de Brasília e vitest`.

### Task 2: regra de risco (função pura)

**Files:** Create `lib/risco.ts`, `lib/risco.test.ts`.

**Interfaces — Consumes:** `diasEntre`, `somarDias` (Task 1). **Produces:**
`JANELA_DIAS = 120`, `LIMITE_PADRAO = 14` ·
`parseLimiteDias(valor: string | undefined): number` (inteiro 7–90, inválido → 14) ·
`classificarRisco(args: { matriculas: MatriculaRisco[]; presencas: PresencaRisco[]; hoje: string; limiteDias: number }): { emRisco: AlunoEmRisco[]; totalAtivos: number }` ·
`excessoDeRisco(emRisco: number, totalAtivos: number): boolean` (≥ 60% e totalAtivos ≥ 5) ·
tipos `MatriculaRisco { alunoId; nome; avatarUrl: string|null; role: "aluno"|"aluno_menor"; turmaNome; dataMatricula }`,
`PresencaRisco { alunoId; data }`,
`AlunoEmRisco { alunoId; nome; avatarUrl; role; turmas: string[]; ultimaPresenca: string|null; primeiraMatricula; diasSemTreinar: number; nivel: "atencao"|"critico"; situacao: "ultima_presenca"|"nunca_veio"|"fora_da_janela" }`.

- [ ] Testes (nomes e asserts): presença há 3 dias, limite 14 → fora; há 14 → dentro, `atencao`; há 28 → `critico`;
  matrícula há 5 dias sem presença → fora; matrícula há 20 dias sem presença → dentro, `nunca_veio`, dias 20;
  matrícula há 200 dias sem presença → `fora_da_janela`; duas turmas (turmas sem repetição, `totalAtivos` conta
  aluno uma vez, presença em qualquer turma tira do risco); ordenação por `diasSemTreinar` decrescente;
  presença com data futura → dias 0, fora; presença de aluno sem matrícula é ignorada; `parseLimiteDias`
  (`undefined`→14, `"abc"`→14, `"3"`→7, `"30"`→30, `"1000"`→90, `"14.7"`→14); `excessoDeRisco(3,5)`=true,
  `excessoDeRisco(2,5)`=false, `excessoDeRisco(4,4)`=false.
- [ ] Rodar → falha. Implementar: agrupa por aluno, última presença = maior data ≤ hoje; referência =
  última presença ou menor `dataMatricula`; situação conforme a spec.
- [ ] Rodar → passa. Commit `feat: regra de alunos em risco`.

### Task 3: leitura, tela e lembrete

**Files:** Create `lib/queries/risco.ts`, `app/(app)/aulas/em-risco/page.tsx`,
`app/(app)/aulas/em-risco/actions.ts`, `app/(app)/aulas/em-risco/lembrete-button.tsx`.
Modify `lib/domain.ts` (`TIPO_NOTIFICACAO_LABELS.ausencia = "Aluno ausente"`).

**Interfaces — Consumes:** Task 1 e 2. **Produces:**
`getAlunosEmRisco(supabase, { limiteDias: number }): Promise<{ emRisco: AlunoEmRisco[]; totalAtivos: number; hoje: string }>` ·
`getUltimosLembretes(supabase, alunoIds: string[]): Promise<Record<string, string>>` (aluno → ISO do último, só dono) ·
`enviarLembreteAusencia(alunoId: string): Promise<{ error: string | null; success?: boolean }>`.

- [ ] `getAlunosEmRisco`: matrículas ativas de turmas ativas (`turmas!inner`, `.eq("turmas.ativo", true)`) com
  perfil papel aluno/aluno_menor; presenças `presente = true` com `aulas!inner(data)` desde `hoje − 120`;
  paginar de 1000 em 1000 ordenando por `id`; chamar `classificarRisco`.
- [ ] Ação: exige `profile.role === "dono"`; checa bloqueio de 3 dias em `notificacoes_enviadas`
  (`tipo = 'ausencia'`, `.contains("destinatarios", [alunoId])`); insere push ao aluno; se `aluno_menor`, outra
  linha aos responsáveis (`responsaveis_alunos`); `revalidatePath("/aulas/em-risco")`. Texto genérico, sem dias.
- [ ] Página (server): `requireProfile`, só dono/professor (senão `redirect("/")`); `searchParams: Promise<{ dias?: string }>`;
  filtros 7/14/30 como links; aviso se `excessoDeRisco`; lista com `Avatar`, nome, turmas, texto de situação,
  `Badge` (`warning`/`danger`), botão "Chamar no chat" (`iniciarConversa.bind`) e, só dono, `LembreteButton`
  (cliente, `useActionState`, mostra "Lembrete enviado há N dias" e fica desabilitado).
- [ ] `npx tsc --noEmit`, `npx eslint` limpos. Commit `feat: tela de alunos em risco com lembrete por push`.

### Task 4: entradas na interface

**Files:** Modify `app/(app)/page.tsx` (cartão no `DonoStats`), `app/(app)/aulas/page.tsx` (botão no header).

- [ ] Cartão "Alunos em risco" no `DonoStats`: `Link` para `/aulas/em-risco` envolvendo `StatCard` com
  `getAlunosEmRisco(supabase, { limiteDias: 14 })`; se a leitura falhar, mostra "—" sem derrubar o painel.
- [ ] `/aulas`: `LinkButton variant="secondary"` "Alunos em risco" para dono e professor.
- [ ] tsc/eslint limpos. Commit `feat: atalhos para alunos em risco`.

### Task 5: migration do fuso (0024)

**Files:** Create `supabase/migrations/0024_fuso_horario_lembretes.sql`.

- [ ] `create or replace` de `enviar_lembretes_aula()` e `enviar_lembretes_mensalidade()` usando
  `v_agora := now() at time zone 'America/Sao_Paulo'`, `v_hoje := v_agora::date`, `v_hora := v_agora::time`
  no lugar de `current_date`/`current_time`; manter janela de 25–35 min e cron como estão.
- [ ] Com acesso ao Supabase: `show timezone`, aplicar a migration, conferir as duas funções
  (`pg_get_functiondef`) e rodar uma simulação sem inserir. Sem acesso: entregar o arquivo e avisar.

### Task 6: fechamento

- [ ] `npm test`, `npx tsc --noEmit`, `npx eslint`, `npm run build` (com `.env.local` copiado do clone).
- [ ] README: seção curta "Testes" e "Alunos em risco". Push da branch e PR em rascunho (sem mesclar).
