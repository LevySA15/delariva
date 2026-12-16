# Baixar meus dados (portabilidade e acesso, LGPD)

Data: 16/12/2026. Tamanho: mudança pequena (sem migration, sem tabela nova). Pedido do Levy: "começa o baixar meus dados".

## Por quê

A Política de Privacidade (seção 9) promete acesso e portabilidade dos dados, e a Play Store exige que o app tenha caminho para isso junto com a exclusão de conta (PR #14). Hoje a pessoa só consegue ver pedaço dos próprios dados espalhado em várias telas e não consegue levar nada embora.

## O que a pessoa vê

No Perfil, um cartão "Meus dados" com um link. A página `/perfil/meus-dados` mostra:

- um parágrafo curto dizendo o que o arquivo contém e o que NÃO contém;
- a lista do que existe em cada grupo, com contagem ("Presenças: 48", "Mensalidades: 9"...);
- o botão **Baixar arquivo (.json)**;
- "Ver o conteúdo aqui" (um `<details>` com o mesmo JSON), para quem não consegue baixar.

O arquivo é um JSON bonito (indentado), com chaves em português, um bloco `sobre` (quando foi gerado, versão do formato, quem é a conta, o que não entra) e um bloco por assunto.

## O que entra (só o que é da própria pessoa)

perfil (inclui telefone, nascimento, desconto, dia de vencimento), vínculos familiares (nome do responsável/dependente), turmas e matrículas, lista de espera, pedidos de matrícula, presenças (com data e turma), graduações, avaliações (com critérios), mensalidades, mensagens que ELA escreveu (chat de turma, conversas diretas, mural), notificações que recebeu, aparelhos com notificação (só plataforma e data; o token do aparelho não sai), pagamentos recebidos (professor).

## O que NÃO entra (e o arquivo diz isso)

- Mensagens escritas por outras pessoas e dados pessoais de terceiros (telefone, e-mail de colegas).
- Avaliações que um professor escreveu sobre alunos (são dado do aluno, não do professor).
- Dados de dependentes: quem exerce o direito do menor é o responsável, olhando o perfil do dependente; o arquivo do responsável traz só o vínculo.

## Anti-objetivos

Truncar sem avisar: o PostgREST devolve no máximo 1000 linhas por consulta; um arquivo de "todos os meus dados" que corta o chat em silêncio seria pior que não ter. Por isso toda consulta é paginada até acabar.

## Abordagens consideradas

1. **Só um botão que baixa o JSON (rota de download).** Simples, mas no app Android o WebView não trata download (não há `DownloadListener`; os CSVs do financeiro têm o mesmo limite): a pessoa tocaria e nada aconteceria.
2. **Função no banco (RPC `exportar_meus_dados`) devolvendo tudo.** Exigiria migration e o Levy aplicar no SQL Editor; ganho pequeno, já que o servidor Next consulta com a sessão da pessoa (RLS faz o filtro).
3. **Página que MOSTRA os dados + botão de baixar o arquivo (escolhida).** Funciona no WebView (a pessoa vê e copia), e no navegador baixa. Sem migration. Consultas pelo cliente do servidor com a sessão da própria pessoa: o RLS é a segunda trava, e cada consulta ainda filtra pelo id dela.

## Decisões minhas (o Levy não escolheu)

- Formato JSON, versão 1 (portabilidade pede formato estruturado e legível por máquina).
- Nome do arquivo `delariva-meus-dados-AAAA-MM-DD.json` (data de Brasília).
- Resposta com `Cache-Control: private, no-store`.
- O texto da Política (seção 9) passa a citar "Baixar meus dados" num PR seguinte, depois do #14, que também mexe no texto e em `VERSAO_LEGAL`; mexer nos dois ao mesmo tempo só geraria conflito.

## Partes

- `lib/meus-dados.ts` (puro, testado): monta o objeto do arquivo, nome do arquivo, resumo com contagens, `paginar`.
- `lib/queries/meus-dados.ts`: consultas (paginadas) com o cliente da pessoa.
- `app/(app)/perfil/meus-dados/page.tsx` e `.../arquivo/route.ts`.
- Cartão no `perfil/page.tsx`.

## Não verificado até aqui

Com banco e login reais (só o Levy tem conta em produção); WebView Android.
