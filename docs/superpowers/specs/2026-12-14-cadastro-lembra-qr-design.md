# Cadastro que lembra o QR do check-in

Data: 14/12/2026. Sem migration.

## Problema

O aluno que ainda não tem conta escaneia o QR da aula (`/checkin/<turma>`). O sistema manda para `/login?next=/checkin/<turma>`, e aí o destino se perdia:

1. "Cadastre-se" levava a `/cadastro` sem o destino.
2. Depois do cadastro, a tela "Confirme seu e-mail" e o link do e-mail também não carregavam o destino.
3. Quem confirmava o e-mail entrava no início, não no check-in.

## O que muda

- O destino (`next`) atravessa `login → cadastro → confirme o e-mail → login`, sempre validado por `caminhoInternoSeguro` (só caminhos internos; início e telas de entrada não contam como destino).
- `lib/redirecionamento.ts` ganha três funções puras, com testes:
  - `destinoDeRetorno(valor)`: o caminho seguro, ou `""`.
  - `comDestino(caminho, next)`: anexa `next` (com `?` ou `&`) só quando há destino útil.
  - `enderecoDeConfirmacao(origem, next)`: `<site>/login?next=...`, ou `undefined` sem destino ou sem site conhecido.
- `signup` manda `emailRedirectTo` **somente** quando há destino; cadastros comuns continuam exatamente como eram.
- `/cadastro` passou a ser página de servidor que lê `searchParams` e entrega o destino ao formulário (`cadastro-form.tsx`). O HTML continua trazendo o formulário completo.
- Mensagem do check-in para quem ainda não está matriculado: "Você ainda não está matriculado nesta turma. Peça ao professor para te matricular e escaneie o QR de novo."

## Fora do escopo (decisões que são do Levy)

- **Matrícula**: conta nova não está matriculada em nenhuma turma; quem matricula é o professor ou o dono. Deixar o aluno se matricular sozinho pelo QR exigiria mudar uma regra do banco (migration) e abre a turma a quem tiver a foto do QR. Não foi feito.
- **Link do e-mail**: o Supabase só honra o `emailRedirectTo` se o endereço for aceito pelo projeto (mesmo domínio do site costuma bastar). Se não aceitar, usa o endereço padrão e o aluno entra pelo login normal, sem destino. Não há perda de acesso, só do atalho.
- **App Android**: o e-mail abre no Chrome, não dentro do app. O aluno confirma lá e entra de novo (no Chrome ou no app); o atalho para o check-in só vale no navegador que abriu o link.

## Verificação

- `vitest`: 148 testes (8 arquivos). `eslint` e `tsc` limpos. `next build` ok.
- Navegador real (Chromium sem interface, 19 verificações): QR sem sessão → `/login?next=...`; clicar em "Cadastre-se" e em "Entrar" mantém o destino; destinos inválidos (`//evil.com`, endereço completo, `/login`, valor repetido) viram vazio; `/cadastro` sem rolagem horizontal em 320 px.
- **Não verificado**: cadastro real e e-mail real (exigiria criar conta no banco de produção); comportamento do Supabase com o `emailRedirectTo`.
