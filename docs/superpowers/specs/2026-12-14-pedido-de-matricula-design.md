# Pedido de matrícula pelo QR do check-in

Data: 14/12/2026. Migration 0028 (a 0027 é a correção do `checkin_qr`, PR à parte). Aprovado pelo Levy: opção 1 (pedido com aprovação), aprovam o dono e os professores da própria turma.

## Problema

Quem escaneia o QR da aula sem estar matriculado **não consegue nem ler a turma** (a regra `turmas_select` só libera dono, professor da turma, matriculado e responsável de matriculado). Hoje essa pessoa cai numa página 404. E só o dono pode matricular (`matriculas_insert` é só dono), então não há caminho para o aluno novo entrar numa turma sem o dono agir por fora do app.

## O que muda

**Aluno** (`aluno` ou `aluno_menor`), na tela do QR (`/checkin/<turma>`), vê uma das situações:

| situação | o que aparece |
| --- | --- |
| `matriculado` | botão "Confirmar presença" (como hoje) |
| `pode_pedir` | botão "Pedir para entrar" |
| `pendente` | "Pedido enviado. Quando a academia aceitar, escaneie o QR de novo." |
| `recusado` | "Seu pedido não foi aceito. Fale com a academia." |
| `lista_espera` | "Você está na lista de espera desta turma." |
| `turma_inativa` | "Esta turma não está mais ativa." |
| `nao_pode_pedir` | "Só alunos matriculados marcam presença por aqui." (dono, professor, responsável) |

**Quem aprova** (dono, ou professor da turma do pedido): cartão na tela inicial ("N pedidos de matrícula") e página `/aulas/pedidos` com Aceitar e Recusar. Turma cheia: aceitar coloca na lista de espera que já existe. Se o push estiver funcionando, o aprovador recebe um aviso a cada pedido e o aluno recebe o resultado.

## Banco (0028)

- Tabela `pedidos_matricula` (`pendente` | `aceito` | `recusado`), um pedido por pessoa por turma. Ninguém escreve nela direto: só as funções abaixo (sem policy de escrita e `revoke` de insert/update/delete).
- `situacao_checkin(turma)`: dados mínimos da turma (nome, dias, horário) mais a situação da pessoa. Existe porque quem não é matriculado não lê a turma.
- `pedir_matricula(turma)`: só aluno e aluno menor, turma ativa, sem matrícula nem lista de espera. Recusado não repete; quem saiu da turma (pedido antigo aceito) pode pedir de novo.
- `pedidos_pendentes()`: só dono e professor da turma; devolve nome, turma e data (nunca e-mail ou telefone).
- `decidir_pedido(pedido, aceitar)`: só dono ou professor da turma; trava a turma para contar as vagas.
- Todas `SECURITY DEFINER`, com `revoke` de `public` e `anon` e `grant` só para `authenticated`.

## Decisões minhas (ajustáveis)

- O professor ganha um poder novo, mas só por esta função: decidir pedidos pendentes da própria turma. Não ganha a tela de matrícula geral nem a regra `matriculas_insert`.
- Pedido recusado não pode ser repetido pela própria pessoa. O dono ainda pode matricular manualmente.
- O aluno recebe aviso também quando recusam, com texto neutro.
- Pedido pendente de quem o dono matriculou por fora some da lista do aprovador (a lista ignora quem já está matriculado).

## Fora do escopo

- Matrícula automática, convite por link e plano/mensalidade (matrícula não gera cobrança hoje).
- Corrigir `avatars` público e `profiles_select`.

## Dependência e ordem de aplicação

A 0027 (PR #12) corrige o `checkin_qr`, que falhava sempre com "column reference aula_id is ambiguous". Sem ela o aluno aceito ainda não consegue marcar presença. Aplicar **0027 e depois 0028** no SQL Editor; o app tolera a 0028 ausente (a tela do QR volta ao comportamento antigo e o cartão da tela inicial não aparece).

## Verificação

- **Banco** (Postgres 16 descartável com stubs do Supabase e as 28 migrations, papéis `authenticated` e `anon`): 70 cenários, todos passaram. Cobrem: `anon` sem execute; aluno sem matrícula não lê a turma, mas vê a situação; pedido idempotente e aviso uma vez só, só para o dono e o professor da turma; aluno não escreve direto na tabela; professor de outra turma, responsável e outro aluno não decidem; aceite matricula e avisa o aluno; turma cheia vai para a lista de espera; recusa não repete; quem saiu pode pedir de novo; quem o dono matricula por fora some da lista; turma inativa e inexistente.
- **App**: vitest 164 testes (16 novos em `lib/matricula.test.ts`), eslint e tsc limpos, `next build` ok. Captura no navegador (30 verificações) das 7 situações do cartão do QR e da lista de pedidos, em 390 e 320 px, sem rolagem horizontal.
- **Não verificável antes de aplicar**: o fluxo ponta a ponta com o Supabase real (conta, PostgREST, push). Os clientes só chamam as funções; as regras estão testadas no banco.
