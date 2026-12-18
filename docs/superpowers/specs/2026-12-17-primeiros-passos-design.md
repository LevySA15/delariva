# Cartão "Primeiros passos" na tela inicial do dono

Data: 17/12/2026. Tamanho: mudança pequena (sem migration, sem tabela nova). Pedido do Levy: "faz o cartão também".

## Por quê

O banco de produção foi zerado para o lançamento (só a conta do Levy, dono). O dono entra e vê quatro zeros e um gráfico vazio, sem saber por onde começar. Há ainda um passo que ninguém descobre sozinho: a mensalidade do mês só nasce sozinha (cron do dia 1º às 06:00 UTC, `gerar_mensalidades_mensal`) para o aluno que **já teve** uma mensalidade lançada antes; sem a primeira lançada à mão, nada é gerado.

## O que o dono vê

Um cartão no topo da tela inicial (só o dono), enquanto faltar algum passo obrigatório:

1. Cadastrar a chave Pix (`/configuracoes/financeiro`)
2. Criar os planos (`/financeiro/planos`)
3. Criar a primeira turma (`/aulas/nova`)
4. Cadastrar os professores, **opcional** (`/configuracoes/usuarios`): quem dá aula cria a conta pelo cadastro e o dono muda o perfil para Professor
5. Colocar os alunos nas turmas (QR code da primeira turma, `/aulas/<id>/qrcode`; sem turma, `/aulas`): o aluno escaneia, cria a conta e pede matrícula
6. Lançar a mensalidade de cada aluno (`/financeiro/nova`)

Cada linha mostra feito (verde, riscado) ou falta, o "próximo" destacado e a descrição de uma frase; o cabeçalho mostra "N de 5" e uma barra de progresso. Cada linha é um link para a tela certa.

## Como é calculado (sem guardar nada)

`lib/primeiros-passos.ts` (puro, 10 testes) recebe contagens e devolve os passos. `lib/queries/primeiros-passos.ts` faz 6 leituras em paralelo (pix preenchido, planos ativos, turmas ativas + a primeira, professores, matrículas ativas, mensalidades). Nada é gravado: se o dono desfaz algo, o passo volta a "falta".

- Feito = contagem > 0 (planos e turmas só contam os ativos; professores não contam conta excluída, e a consulta está na lista do teste-guarda `lib/contas-excluidas.test.ts`).
- Os 5 obrigatórios definem o progresso e quando o cartão some; "professores" é opcional (muitas academias têm só o dono dando aula).
- Se qualquer leitura falhar, o cartão some em silêncio (a tela não depende dele), como os demais cartões.

## Decisões minhas (o Levy pode mudar)

- Não há botão "dispensar": o cartão some sozinho quando os 5 obrigatórios estão feitos. Para uma academia que nunca usará Pix ele ficaria na tela; se isso for um caso real, vale um botão de dispensar (exigiria guardar a escolha).
- "Mensalidade lançada" vale com UMA mensalidade no sistema (não confere se todos os alunos matriculados têm a sua).
- Só o dono vê (o professor não monta a academia).

## Anti-objetivos

- Assistente em tela cheia, bloqueio de telas ou obrigação de seguir a ordem.
- Mexer no fluxo de cadastro de professor (continua: cria a conta, o dono muda o perfil).
- Qualquer mudança no banco.

## Como foi verificado

- vitest (252 no total), eslint, `tsc` e `next build` ok.
- Navegador (Chromium), página temporária (apagada) com três estados reais: academia vazia (0 de 5), como está hoje com os planos criados (1 de 5) e quase pronta (4 de 5, "próximo" cai na mensalidade; passo dos alunos aponta para `/aulas/t1/qrcode`). Sem erro de console.
- **Não visto com login e banco reais** (as leituras dependem de RLS; só testes puros e a leitura equivalente por contagem).
