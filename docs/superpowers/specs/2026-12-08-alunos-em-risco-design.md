# Alunos em risco + correção de fuso horário — desenho

Aprovado pelo Levy em 08/12/2026 ("pode ir") depois da proposta curta na conversa.

## Intenção e porquê

O dono da academia não tem como ver quem parou de treinar. A presença só vira ranking e conquista. Aluno
que some é o sinal mais barato de evasão, e o sistema já tem tudo para detectar (presenças, matrículas, push,
chat). Junto, corrige-se um erro de fuso: os lembretes automáticos e a "data de hoje" usam a hora do servidor
(UTC), não a de Brasília.

## Metas

- Lista "Alunos em risco" para dono (todos) e professor (só alunos das turmas que leciona, porque a RLS já
  limita o que ele lê). Mostra quem está matriculado numa turma ativa e não tem presença há N dias.
- Dono pode, com um clique por aluno, mandar um lembrete por push ("Enviar lembrete"). Dono e professor podem
  abrir o chat direto ("Chamar no chat").
- Cartão "Alunos em risco" no início do painel do dono; atalho na tela Aulas para dono e professor.
- Lembretes automáticos de aula e mensalidade passam a usar o fuso `America/Sao_Paulo`.
- "Hoje" no app (chamada) passa a ser a data de Brasília.

## Não-metas e anti-metas

- Nenhum envio automático ou em massa. Cada lembrete sai por clique do dono, para um aluno.
- Sem gateway de Pix, sem iOS, sem mexer em dados de produção além da migration 0024.
- Anti-meta: marcar a academia inteira como "em risco" porque ninguém registrou chamada ou houve recesso. A
  tela avisa quando mais de 60% dos alunos aparecem em risco.

## Regras

- Em risco = matriculado (matrícula ativa, turma ativa, papel aluno ou aluno_menor) e
  `diasSemTreinar >= limite` (padrão 14; escolhas 7, 14, 30; parâmetro `?dias=` limitado a 7–90).
- `diasSemTreinar` = hoje (Brasília) − última presença (`presente = true`); se nunca houve presença, hoje −
  matrícula ativa mais antiga. Aluno recém-matriculado só aparece depois de `limite` dias.
- Nível: `critico` quando `diasSemTreinar >= 2 × limite`, senão `atencao`.
- Janela de leitura das presenças: 120 dias. Sem presença na janela e matrícula mais antiga que a janela →
  "Sem presença nos últimos 120 dias".
- Lembrete: só o dono; bloqueado se já houve lembrete (`tipo = 'ausencia'`) para o aluno nos últimos 3 dias;
  para `aluno_menor` também vai uma notificação aos responsáveis vinculados.
- O texto do push é genérico e amigável, sem número de dias.

## Abordagens consideradas

1. **Cálculo no TypeScript, lendo tabelas existentes (escolhida)**: sem migration para a funcionalidade, regra
   pura e testável, RLS cuida das permissões. Custo: lê presenças da janela (≈ 8 páginas de 1000 linhas no
   pior caso).
2. Função SQL (RPC) com a última presença por aluno: mais leve, mas obriga a rodar SQL antes do deploy.
3. Coluna/tabela materializada com a última presença: precisa de gatilhos e manutenção. Exagero para o tamanho.

## Cabe ao construtor decidir

Layout fino da tela, texto das mensagens de vazio e nomes internos, seguindo os componentes existentes
(`Card`, `Badge`, `Button`, `EmptyState`, `PageHeader`).
