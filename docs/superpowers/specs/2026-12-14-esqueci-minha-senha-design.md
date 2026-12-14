# Esqueci minha senha — desenho

Data: 2026-12-14. Sem migration (a recuperação usa só o Supabase Auth).

## Intenção

Hoje não há como recuperar uma senha: o login só tem "Entrar" e "Cadastre-se", e o perfil não tem "trocar senha". Quem esquecer a senha (inclusive o único dono) fica trancado fora. É pré-requisito para abrir o sistema a alunos de verdade.

## Objetivos

- Link "Esqueci minha senha" no login → tela que pede o e-mail → e-mail com link → tela para criar a nova senha.
- "Trocar senha" no perfil, para quem já está logado (pede a senha atual).
- Funcionar no app Android (WebView do Capacitor) e no navegador, mesmo quando o link do e-mail abre em OUTRO navegador/aparelho que o do pedido.

## Fora do escopo

- Migration, mudança de papéis, área Dev (ela continua como está), termos/LGPD, confirmação de cadastro.
- Criar ou trocar a senha de qualquer pessoa por conta própria.

## Abordagens consideradas

1. **Link padrão do Supabase com código (PKCE)** — zero mudança no painel, mas a "chave" do código fica no navegador de quem pediu; abrir o link em outro navegador (caso comum: pede no app, clica no Gmail → Chrome) falha. Descartada como caminho principal; mantida só como reserva (a tela de confirmação também aceita `?code=`).
2. **Link com `token_hash` + botão de confirmação (escolhida)** — o e-mail leva a `/auth/confirmar?token_hash=…&type=recovery`; a pessoa clica em "Continuar" e o servidor valida (`verifyOtp`). Funciona em qualquer navegador. O botão evita que o antivírus/pré-visualização do e-mail gaste o link de uso único só abrindo a página. Custo: trocar o modelo de e-mail "Reset password" no painel do Supabase (`{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery`).
3. **Código de 6 dígitos digitado pela pessoa** — também funciona em qualquer aparelho, mas é mais passos e também exige trocar o modelo de e-mail.

## Fluxo

1. `/esqueci-senha` (pública): e-mail → `resetPasswordForEmail`. Resposta sempre igual, exista a conta ou não ("Se esse e-mail estiver cadastrado, enviamos o link"). Só erros reais (limite de envios, falha de envio) aparecem como erro.
2. `/auth/confirmar` (acessível logado ou não, nunca redireciona antes de a pessoa clicar): botão "Continuar" → ação `verifyOtp({ type: "recovery", token_hash })` (ou `exchangeCodeForSession(code)` na reserva) → cria a sessão → `/redefinir-senha`. Link vencido/usado → mensagem + link para pedir outro. Só aceita `type=recovery`.
3. `/redefinir-senha` (exige sessão): nova senha + confirmação (mínimo 6, igual ao cadastro) → `updateUser({ password })` → tela de sucesso com link para o sistema. Sem sessão cai no login (comportamento do proxy).
4. `/perfil`: cartão "Trocar senha": senha atual (conferida com `signInWithPassword`), nova, confirmação.

## Segurança

- Sem revelar se o e-mail existe; e-mail normalizado (trim + minúsculas).
- Destino depois do link é fixo (`/redefinir-senha`), não vem da URL: sem redirecionamento aberto.
- `redirectTo` da reserva só usa a origem da requisição; o Supabase só aceita o que está na lista de URLs permitidas (`https://delarivasaj.vercel.app/**`).
- Mensagens de erro em português, sem texto cru do Supabase.

## Testes

Regras puras em `lib/senha.ts` e `lib/redirecionamento.ts` (vitest). Telas verificadas no navegador (sem pedir e-mail real). Ponta a ponta com e-mail real só depois do deploy e da troca do modelo de e-mail, pela caixa do Levy.
