# DELARIVA - SAJ

Sistema de controle operacional da academia de Jiu-Jitsu DELARIVA: perfis
(Aluno, Professor, Dono, Aluno Menor, Responsável), módulos de Aulas,
Graduação, Financeiro, Chat e Configurações — cada um mostrando só o que o
papel da pessoa permite.

- **Web**: Next.js (App Router) + Tailwind
- **Backend**: Supabase (Postgres + Auth + Storage + Realtime), com RLS
  garantindo as permissões por papel no próprio banco
- **Android**: Capacitor, carregando o site publicado dentro de um WebView
  nativo (ver seção abaixo)

## Setup do Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Rode as migrations em `supabase/migrations/` **na ordem numérica**, pelo
   SQL Editor do painel do Supabase ou pela CLI (`supabase db push`).
3. Copie `.env.local.example` para `.env.local` e preencha com a URL e a
   anon key do seu projeto (Project Settings → API).

```bash
cp .env.local.example .env.local
```

## Desenvolvimento web

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). A primeira tela vai
pedir login — crie uma conta em `/cadastro` (Aluno, Aluno Menor ou
Responsável; Dono e Professor não podem ser escolhidos ali, ver "Quem pode
ser dono ou professor" abaixo). O **primeiro Dono** se cria direto no banco:
cadastre a conta, confirme o e-mail e rode no SQL Editor
`update profiles set role = 'dono' where email = '...';`. Depois disso, o
próprio Dono altera o papel de qualquer usuário em **Configurações → Usuários**.

## Testes

```bash
npm test
```

Roda o vitest nas regras puras de `lib/` (datas em fuso de Brasília e regra de alunos em risco). As telas e o
banco não têm teste automatizado ainda.

## Alunos em risco

Tela `/aulas/em-risco` (dono e professor): matriculados em turma ativa sem presença há 7, 14 (padrão) ou 30
dias. O dono pode mandar um lembrete por push, um aluno por clique (no máximo um a cada 3 dias por aluno); o
push só chega a quem instalou o app Android. A regra está em `lib/risco.ts`; a leitura, em
`lib/queries/risco.ts`. Desenho e plano em `docs/superpowers/`.

## Aulas de hoje

Cartão no início da tela inicial de dono, professor e aluno-instrutor: lista as turmas ativas com aula no dia
da semana de hoje (Brasília) e mostra "Fazer chamada" ou "N de M presentes". Tocar leva direto à chamada da
turma (`/aulas/<id>#chamada`). O dono vê todas as turmas; os demais, só as que lecionam. A regra está em
`lib/chamada.ts`; a leitura, em `lib/queries/chamada.ts` (só lê: não cria a aula do dia).

A chamada convive com o check-in por QR: a lista se atualiza ao voltar para a aba e a cada 30 s (os check-ins
aparecem marcados sozinhos), e "Salvar chamada" só grava por cima quem o professor mexeu; os demais só ganham
registro se ainda não tiverem (`planejarGravacao` em `lib/chamada.ts`). Antes, uma lista antiga na tela
desfazia os check-ins feitos depois que a página abriu. Há também "Marcar todos" e o contador de marcados.

"Salvar chamada" (`aulas/[turmaId]/chamada-form.tsx`) mostra "Salvando...", depois "Chamada salva: N de M
presentes" ou o erro real do banco. O envio é por `onSubmit`, não por `<form action>`: no React 19 o `<form
action>` reseta os checkboxes ao terminar (testado em navegador, voltavam ao estado de quando a página abriu).

## Login e volta para onde a pessoa ia

Quem escaneia o QR do check-in com a câmera do celular abre o navegador, onde em geral não está logado. O
proxy (`lib/supabase/middleware.ts`) manda para `/login?next=<destino>` e, depois de entrar, a ação de login
volta para o destino (antes caía na tela inicial e o aluno tinha de escanear de novo). O destino vem da URL,
então só passa caminho interno: `lib/redirecionamento.ts` recusa `//`, `\`, caracteres de controle, outros
sites e as telas de login/cadastro (evita redirecionamento aberto e laço). O parâmetro interno `_rsc` do Next
é removido do destino. Quem ainda não tem conta passa pelo cadastro e volta ao QR manualmente (não coberto).

## Quem pode ser dono ou professor

Ninguém vira dono ou professor sozinho. Quem cria conta em `/cadastro` escolhe só entre aluno, aluno menor e
responsável (`lib/cadastro.ts`); o dono dá o acesso de professor (ou outro dono) em Configurações > Usuários.
Quem realmente segura é o banco (migration `0026`), porque a chave pública permite chamar o cadastro e editar
o próprio perfil sem passar pela tela: `handle_new_user` só aceita esses três perfis (qualquer outro valor vira
aluno) e o gatilho `profiles_proteger_colunas` impede que quem não é dono mude `role`, `desconto_percentual`,
`dia_vencimento` ou `recebe_pagamento` (nome, telefone, bio etc. continuam livres). Escrita sem usuário logado
(SQL Editor, chave de serviço, cron) passa, então o **primeiro dono** ou uma conta de teste de outro perfil se
cria direto no banco: cadastre a conta normalmente e rode `update profiles set role = 'dono' where email = '...'`.

## Fuso horário

A academia usa `America/Sao_Paulo`. O servidor roda em UTC, então no app use sempre `lib/datas.ts`
(`hojeISO()`) em vez de `new Date().getDate()`. No banco, a migration `0024` faz os lembretes automáticos e o
check-in por QR usarem a data/hora de Brasília — aplique-a antes de publicar o app.

## Deploy (produção)

Faça o deploy do app Next.js normalmente (ex: [Vercel](https://vercel.com)),
configurando as mesmas variáveis de ambiente do `.env.local` no ambiente de
produção.

## App Android (Capacitor)

O app usa Server Components, Server Actions e middleware de autenticação do
Next.js — por isso **não é possível gerar um build estático** (`next
export`) para embutir no APK. Em vez disso, o Capacitor abre a versão já
publicada do site dentro de um WebView nativo do Android.

1. Depois de publicar o site em produção, edite `capacitor.config.ts` e
   troque `PRODUCTION_URL` pela URL real (ex: `https://delariva.vercel.app`).
2. Sincronize e abra o projeto Android:

   ```bash
   npm run cap:sync
   npm run cap:open
   ```

3. O Android Studio abre o projeto em `android/`. Gere o APK por lá
   (Build → Build Bundle(s) / APK(s) → Build APK(s)), ou publique na Play
   Store normalmente.

Ícone, splash screen e nome do app podem ser personalizados em
`android/app/src/main/res/` (ver
[docs do Capacitor](https://capacitorjs.com/docs/android/configuration)).

### APK assinado para download direto (sem Play Store)

A academia distribui o app por download direto: a página pública `/baixar-app` traz o botão e o passo a passo
de instalação, e o arquivo é servido em `/delariva-saj.apk` (fica em `public/delariva-saj.apk`, assinado).

```bash
bash scripts/criar-chave-apk.sh   # UMA vez: cria ~/delariva-chaves/ (chave + senha, fora do repositório)
npm run apk                       # sincroniza o Capacitor, gera o release assinado e copia para public/
```

- **Guarde uma cópia de `~/delariva-chaves/`** em lugar seguro. O Android só atualiza um app por cima se o
  novo APK for assinado com a MESMA chave; sem ela, quem já instalou precisa desinstalar e instalar de novo.
  O repositório é público: a chave e a senha nunca entram nele (`.gitignore` e um teste de guarda cobrem).
- `npm run apk` roda o Gradle dentro de um teto de memória (2,8 GB, sem swap) e com um só trabalhador, porque o
  PC de desenvolvimento tem 7 GB. Leva uns 6 minutos na primeira vez (baixa o Gradle e as dependências).
  Exige Node 22 (o script procura no nvm), JDK 21 e o Android SDK em `~/Android/Sdk` (ou `ANDROID_HOME`).
- O app só carrega `https://delarivasaj.vercel.app` (ver `capacitor.config.ts`): mudar de domínio exige gerar
  e distribuir um APK novo. O conteúdo do sistema muda sem APK novo; só o próprio app (ícone, permissões, plugins)
  precisa dele.
- Para publicar uma versão nova: suba `versionCode` e `versionName` em `android/app/build.gradle`, ajuste
  `VERSAO_DO_APK` em `lib/app-android.ts` (um teste confere), rode `npm run apk` e envie o APK novo no mesmo PR.
- Não testado em celular de verdade: o APK foi conferido com `apksigner`/`aapt2` (assinatura v2, pacote
  `br.com.delariva.saj`, não depurável, `minSdk` 24), mas a instalação e a abertura no aparelho não.

### iOS

Ainda não configurado. Quando chegar a hora, basta rodar
`npx cap add ios` (requer macOS + Xcode) — o mesmo `capacitor.config.ts` já
serve, sem mudanças no código do app.

## Estrutura

- `app/(auth)` — login e cadastro
- `app/(app)` — área logada, com o menu lateral filtrado por papel
  (`components/sidebar.tsx`) e um módulo por pasta: `aulas`, `graduacao`,
  `financeiro`, `chat`, `configuracoes`, `perfil`
- `lib/domain.ts` — regras de negócio (papéis, módulos por papel, faixas
  IBJJF, critérios de avaliação)
- `lib/supabase/` — clients Supabase (browser/server/middleware) e os tipos
  do banco
- `lib/queries/` — leituras do banco reaproveitadas entre páginas
- `supabase/migrations/` — schema completo (tabelas, enums, RLS)
