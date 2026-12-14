# Termos e Privacidade — plano de implementação

> **Para quem executar:** superpowers:executing-plans (execução nativa, na própria sessão). Passos com `- [ ]`.

**Objetivo:** publicar Termos de Uso e Política de Privacidade fiéis ao que o sistema faz e exigir o aceite no cadastro.

**Arquitetura:** texto como dados em `lib/legal/` (testável) → componente `DocumentoLegal` → duas páginas em um grupo de rotas `(legal)` com layout de leitura; aceite validado por função pura e gravado nos metadados do Auth.

**Spec:** `docs/superpowers/specs/2026-12-14-termos-e-privacidade-design.md`

## Restrições globais

- Português do Brasil com acentos, voz de "você", frases curtas. Sem inventar fatos: só o que o código/banco confirma (levantamento no spec). Dados que faltam (CNPJ, e-mail de privacidade, foro) ficam opcionais em `lib/legal/academia.ts`.
- Mesma aparência escura das telas de entrada; sem dependência nova.
- Sem migration. Next 16: ler `node_modules/next/dist/docs/` antes de API nova.

## Foco da revisão

1. Nenhum documento pode sair com "[…]", "TODO", "preencher" ou "undefined"/"null" (teste sobre o texto renderizado).
2. Contato com e sem e-mail configurado (ambos coerentes).
3. Cadastro sem aceite, ou de menor sem autorização, é recusado no servidor (teste de `validarAceite`).
4. `/termos` e `/privacidade` abrem logado e deslogado sem redirecionar (teste de `tipoDeRota`).
5. Link nas telas de entrada abre em nova aba (não perde o formulário).

### Tarefa 1: conteúdo e estrutura (`lib/legal/`)

**Arquivos:** criar `tipos.ts`, `versao.ts`, `academia.ts`, `termos.ts`, `privacidade.ts`, `legal.test.ts`.

**Interfaces — produz:**
- `Bloco`, `Secao`, `Documento` (tipos); `VERSAO_LEGAL = "2026-12-14"`; `dataDaVersao(versao?: string): string` → "14 de dezembro de 2026".
- `DadosDaAcademia`, `ACADEMIA`, `identificacaoDoControlador(a)`, `blocosDeContato(a)`, `textoDoForo(a)`.
- `termosDeUso(a?: DadosDaAcademia): Documento`, `politicaDePrivacidade(a?: DadosDaAcademia): Documento`.

- [ ] Escrever `legal.test.ts` (foco 1 e 2, ids únicos, seções obrigatórias da política: dados coletados, finalidades/bases, compartilhamento, transferência internacional, crianças e adolescentes, retenção, direitos, segurança, cookies, contato) e ver falhar.
- [ ] Implementar os módulos; ver passar. Commit.

### Tarefa 2: aceite no cadastro

**Arquivos:** criar `lib/legal/aceite.ts`, `aceite.test.ts`; modificar `app/(auth)/actions.ts` (`signup`), `app/(auth)/cadastro/page.tsx`.

**Interfaces — produz:** `validarAceite(entrada: { role: string; aceite: boolean; autorizacao: boolean }): string | null`; `metadadosDeAceite(agora: Date, versao?: string): { termos_aceitos_em: string; termos_versao: string }`.

- [ ] Testes (foco 3), implementar, ligar na ação `signup` (campos `aceite`, `autorizacao`; metadados em `options.data`) e no formulário (caixas `required`). Commit.

### Tarefa 3: páginas, layout e proxy

**Arquivos:** criar `app/(legal)/layout.tsx`, `app/(legal)/termos/page.tsx`, `app/(legal)/privacidade/page.tsx`, `components/documento-legal.tsx`; modificar `lib/redirecionamento.ts`(+teste), `lib/supabase/middleware.ts`.

**Interfaces — produz:** `tipoDeRota` devolve também `"aberta"` para `/termos` e `/privacidade`; o proxy trata `"aberta"` como `"link-de-autenticacao"`.

- [ ] Testes de `tipoDeRota` (foco 4), implementação, páginas com `metadata.title`. Commit.

### Tarefa 4: links

**Arquivos:** modificar `app/(auth)/login/login-form.tsx`, `app/(auth)/cadastro/page.tsx` (rodapé), `components/sidebar.tsx`.

- [ ] Links "Termos de Uso" e "Política de Privacidade" (nova aba nas telas de entrada; foco 5). Commit.

### Tarefa 5: verificação e PR

- [ ] `npx vitest run`, `npx eslint app lib components`, `npm run build` (com teto de memória), `npx tsc --noEmit`.
- [ ] Chromium headless: as duas páginas em 390 px e 1280 px, cadastro (caixa obrigatória, caixa do menor só aparece para Aluno menor), `/termos` e `/privacidade` sem redirecionar.
- [ ] Abrir o PR; mesclar só com ordem do Levy.
