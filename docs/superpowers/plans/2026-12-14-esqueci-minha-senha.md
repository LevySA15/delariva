# Esqueci minha senha — plano de implementação

> **Para quem executar:** superpowers:executing-plans (execução nativa, na própria sessão). Passos com `- [ ]`.

**Objetivo:** recuperar senha pelo e-mail e trocar senha logado, funcionando no app Android e em qualquer navegador.

**Arquitetura:** regras puras em `lib/` (testadas); três Server Actions novas em `app/(auth)/senha-actions.ts` e uma em `app/(app)/perfil/actions.ts`; três telas novas no grupo `(auth)`; o proxy passa a distinguir rota pública / link de autenticação / privada.

**Tecnologia:** Next 16 (App Router, Server Actions, `useActionState`), `@supabase/ssr`, vitest 3.

**Spec:** `docs/superpowers/specs/2026-12-14-esqueci-minha-senha-design.md`

## Restrições globais

- Texto de tela em português do Brasil com acentos; mesma aparência das telas de login (`inputClass` escuro) e do perfil (`Field`/`inputClass` de `components/ui/field`).
- Senha mínima: 6 caracteres. Sem migration. Área Dev intocada.
- Next 16 tem mudanças: ler `node_modules/next/dist/docs/` antes de usar API nova.

## Foco da revisão (casos que a spec não repete)

1. Link vencido ou já usado → mensagem clara + caminho para pedir outro (teste: `mensagemDeErroDeSenha`).
2. E-mail com espaços/maiúsculas → mesma resposta; normalizado (teste: `normalizarEmail`).
3. Senha só com espaços, curta, ou confirmação diferente (teste: `validarNovaSenha`).
4. Pessoa já logada abre o link do e-mail → o proxy não a manda embora antes do clique (teste: `tipoDeRota`).
5. `/auth/confirmar` sem `token_hash` nem `code`, ou com `type` diferente de `recovery` → "link inválido", sem chamar o Supabase.

---

### Tarefa 1: regras puras de senha

**Arquivos:** criar `lib/senha.ts`, `lib/senha.test.ts`.

**Interfaces — produz:**
- `SENHA_MINIMA = 6`
- `validarNovaSenha(senha: string, confirmacao: string): string | null` — `null` se ok; textos: "A senha precisa ter pelo menos 6 caracteres.", "As senhas não são iguais.", senha só de espaços também é recusada.
- `normalizarEmail(valor: unknown): string` — trim + minúsculas; não texto vira `""`.
- `origemDoSite(origin: string | null, host: string | null, proto: string | null): string | null` — `https://host`/`http://host` sem barra final; prefere `origin` válido (http/https), senão `proto`+`host`; qualquer coisa fora do formato devolve `null`.
- `mensagemDeErroDeSenha(codigo: string | undefined): string` — `otp_expired`/`flow_state_expired`/`flow_state_not_found`/`bad_code_verifier` → link vencido; `same_password` → "A nova senha precisa ser diferente da atual."; `weak_password` → senha fraca; `over_email_send_rate_limit`/`over_request_rate_limit` → "Muitas tentativas. Aguarde um minuto e tente de novo."; `session_not_found`/`session_expired` → "Sua sessão expirou. Peça um novo link."; outro → "Não foi possível agora. Tente novamente em instantes."

- [ ] Escrever `lib/senha.test.ts` com um teste por foco 2 e 3 e por código acima; ver falhar (`npx vitest run lib/senha.test.ts`).
- [ ] Implementar `lib/senha.ts`; ver passar.
- [ ] Commit `feat: regras de senha e e-mail (recuperação de senha)`.

### Tarefa 2: o proxy reconhece telas de autenticação e links

**Arquivos:** modificar `lib/redirecionamento.ts`, `lib/redirecionamento.test.ts`, `lib/supabase/middleware.ts`.

**Interfaces — produz:** `tipoDeRota(pathname: string): "publica" | "link-de-autenticacao" | "privada"`. Públicas (com fronteira de caminho): `/login`, `/cadastro`, `/confirme-email`, `/esqueci-senha`. `/auth/…` = link de autenticação. `/redefinir-senha` é privada (exige sessão). `TELAS_DE_AUTENTICACAO` ganha `esqueci-senha` (para o `next` não voltar a ela).

- [ ] Testes: cada caso acima, mais `/loginx` = privada, `/auth/confirmar` = link, `caminhoInternoSeguro("/esqueci-senha")` = `/`.
- [ ] Implementar; no proxy, `link-de-autenticacao` devolve a resposta sem redirecionar (logado ou não); resto igual ao que há hoje.
- [ ] `npx vitest run` todo verde. Commit `feat: proxy reconhece link de autenticação`.

### Tarefa 3: telas e ações de recuperação

**Arquivos:** criar `app/(auth)/senha-actions.ts`, `app/(auth)/esqueci-senha/page.tsx`, `app/(auth)/auth/confirmar/page.tsx`, `app/(auth)/redefinir-senha/page.tsx`; modificar `app/(auth)/login/login-form.tsx` (link "Esqueci minha senha").

**Interfaces — produz** (`type SenhaState = { error: string | null; ok?: boolean }`):
- `pedirRecuperacao(prev, formData): Promise<SenhaState>` — campo `email`; `resetPasswordForEmail(email, { redirectTo: <origem>/auth/confirmar })`; sem erro ⇒ `{ error: null, ok: true }` sempre.
- `confirmarLink(prev, formData): Promise<SenhaState>` — campos ocultos `token_hash`, `type`, `code`; foco 5; `verifyOtp({ type: "recovery", token_hash })` ou `exchangeCodeForSession(code)`; sucesso ⇒ `redirect("/redefinir-senha")`.
- `redefinirSenha(prev, formData): Promise<SenhaState>` — campos `password`, `confirm`; `validarNovaSenha`; `updateUser({ password })`; sucesso ⇒ `{ error: null, ok: true }`.

- [ ] Ler `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md` (Server Actions) antes de escrever.
- [ ] Implementar ações e telas (cliente com `useActionState`, como `login-form.tsx`); `/auth/confirmar` é página de servidor que lê `searchParams` e entrega um formulário cliente com o botão "Continuar".
- [ ] `npx tsc --noEmit` e `npm run lint` sem erros novos. Commit `feat: telas de esqueci/redefinir senha`.

### Tarefa 4: trocar senha no perfil

**Arquivos:** modificar `app/(app)/perfil/actions.ts`, `app/(app)/perfil/page.tsx`; criar `app/(app)/perfil/senha-form.tsx`.

**Interfaces — produz:** `trocarSenha(prev: ProfileFormState, formData): Promise<ProfileFormState>` — campos `atual`, `password`, `confirm`; confere a atual com `signInWithPassword` (erro ⇒ "Senha atual incorreta."); depois `validarNovaSenha` e `updateUser`. `SenhaForm` no fim de `/perfil` (só no próprio perfil, não na visão do responsável).

- [ ] Implementar; `tsc` e `lint` limpos. Commit `feat: trocar senha no perfil`.

### Tarefa 5: verificação e PR

- [ ] `npx vitest run`, `npm run lint`, `npx tsc --noEmit`, `npm run build` (mesmo teto de memória das outras vezes).
- [ ] Abrir as telas no navegador com o servidor local (login → "Esqueci", `/auth/confirmar` sem parâmetro e com `type` errado, `/redefinir-senha` sem sessão → login) e olhar de perto em tela de celular.
- [ ] Abrir o PR (descrição em português, sem migration). Mesclar só com ordem do Levy.
- [ ] Depois do deploy e da ordem de mesclar: trocar o modelo de e-mail "Reset password" no painel do Supabase (guardar o texto antigo) e testar de ponta a ponta pela caixa do Levy.
