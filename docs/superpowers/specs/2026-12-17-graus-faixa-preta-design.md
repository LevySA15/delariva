# Graus da faixa preta (0 a 10, com coral e vermelha)

Data: 17/12/2026. Tamanho: mudança pequena (1 migration que só relaxa uma regra). Pedido do Levy: "a faixa preta no jiu-jitsu pega até 10 graus em tese, porque tem as corais e a vermelha, dá uma pesquisada" e depois "faça".

## Por quê

O sistema só aceitava grau de 0 a 4 em qualquer faixa. Um professor de faixa preta com 3 graus cabia, mas um mestre de 7º grau (coral) não. O Levy vai cadastrar professores de faixa preta e quer o quadro completo.

## O que a pesquisa achou (IBJJF)

- Faixa preta: 1º ao 6º grau seguem pretas ("preta lisa" = grau 0).
- 7º grau: faixa coral vermelha e preta. 8º grau: coral vermelha e branca.
- 9º grau: faixa vermelha. O 10º também aparece como vermelha em tabelas de referência, mas o documento oficial da IBJJF que li só descreve até o 9º; fontes de terceiros dizem que o 10º é reservado aos pioneiros. **Não confirmei o 10º em fonte oficial.** O sistema aceita o 10 porque o Levy pediu o teto teórico.
- Tempo mínimo (IBJJF): 7º = 7 anos desde a graduação anterior ou 31 anos de faixa preta; 8º = 7 anos ou 38; 9º = 10 anos ou 48. O sistema NÃO cobra esses prazos (não é regra de sistema, é decisão da federação/academia).

## Decisão de modelo

A faixa continua `preta` e o grau vai de 0 a 10. Coral e vermelha são uma **aparência** do grau (7–8 coral, 9–10 vermelha), não faixas novas. Motivo: é assim que a IBJJF e o Levy contam (graus da faixa preta), e evita migrar dados e duplicar lógica (conquistas, certificado, ranking).

Alternativa descartada: criar as faixas `coral` e `vermelha`. Exigiria mexer em tudo que lista faixas e deixaria "grau 7" sem sentido.

## O que muda

- `lib/graus.ts` (puro, testado): `grausDaFaixa`, `grauValido`, `aparenciaDaFaixa` (cor lisa para bordas, `fundo` com degradê meio a meio para a coral, etiqueta "coral"/"vermelha" e descrição).
- Formulário de graduação: faixa e grau dependem um do outro (preta mostra 0–10 com "(coral)"/"(vermelha)"; trocar para faixa com menos graus volta o grau a 0).
- Servidor: `registrarGraduacao` recusa grau que a faixa não tem, com mensagem em português (antes só o banco recusava, com erro técnico).
- Selo da faixa, linha do tempo da graduação, borda do Perfil/Membros, linha do tempo do perfil e certificado mostram coral/vermelha.
- **Migration 0032**: troca `graduacoes_grau_check` (0–4) por 0–4 em qualquer faixa **ou** 5–10 só em faixa `preta` adulta. Só relaxa: nenhuma linha existente a viola e o app anterior segue funcionando. Aplicar ANTES de mesclar (senão o formulário oferece 7 e o banco recusa).

## Anti-objetivos

- Não cobrar tempo mínimo entre graus nem idade mínima.
- Não mexer nas conquistas de grau (continuam 1º ao 4º) nem no ranking.
- Não criar faixas novas.

## Como foi verificado

- vitest (`lib/graus.test.ts`, 14 casos) e 255 testes no total, lint e `next build` ok.
- SQL em Postgres 16 descartável (`supabase/testes/graus-faixa-preta.test.sql`): preta adulta 0–10 passa; coloridas e infantis só 0–4; 11, negativo, marrom 5, azul 7, preta infantil 5 e update para roxa com grau 7 falham. Sem a 0032 o teste falha (conferido).
- Navegador (Chromium) numa página temporária com dados de exemplo: selos, linha do tempo e formulário (preta mostra 0–10 com etiquetas; marrom com grau 7 volta a 0; infantil 0–4). Não visto com login/banco reais.
