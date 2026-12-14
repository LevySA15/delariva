# Termos de Uso e Política de Privacidade — desenho

Data: 2026-12-14. Sem migration.

## Intenção

O app guarda dados pessoais de alunos, inclusive menores (nome, e-mail, telefone, data de nascimento, fotos, presença, graduação, mensalidades, mensagens), e não tem termos, política de privacidade nem aceite no cadastro. Isso é exigência da LGPD (arts. 7, 9 e 14) e das lojas de aplicativos (a Play Store pede o endereço de uma política de privacidade). Pré-requisito para abrir o sistema a alunos de verdade.

## Objetivos

- Páginas públicas `/termos` e `/privacidade`, legíveis no celular, acessíveis logado ou não (e usáveis como endereço da política na Play Store).
- Texto que descreve o que o sistema **realmente faz** (levantado no código e no banco em 14/12/2026), em português simples.
- Aceite obrigatório no cadastro, com registro de data e versão; para conta de menor, declaração de que quem cadastra é o responsável legal ou tem a autorização dele.
- Links para os dois documentos nas telas de entrada e na barra lateral.

## Fora do escopo

- Migration (o aceite vai nos metadados da conta no Supabase Auth, `termos_aceitos_em` e `termos_versao`).
- Pedir novo aceite a quem já tem conta (hoje só existe a conta do dono) e fluxo de re-aceite a cada versão nova.
- Exclusão de conta pelo próprio app. Hoje o pedido vai à academia (dito na política).
- Contrato de matrícula da academia e termo de imagem/saúde: são da academia, não do sistema.
- Tornar privado o bucket de avatares (hoje público de propósito, migration 0006): a política diz isso com franqueza; mudar é decisão separada.

## Abordagens consideradas

1. **Texto escrito direto em JSX nas páginas** — simples, mas impossível de testar e de manter coerente entre as duas páginas.
2. **Texto como dados (seções/blocos) em `lib/legal/`, renderizado por um componente único (escolhida)** — dá para testar (seções obrigatórias, ids únicos, nenhum marcador de "preencher depois") e uma troca de dados da academia muda os dois documentos.
3. **Texto em arquivos Markdown** — exige parser/dependência nova; sem ganho aqui.

## Decisões

- **Dados que só o dono tem** (razão social, CNPJ, e-mail para pedidos de privacidade, cidade do foro) ficam em `lib/legal/academia.ts` como campos opcionais. Faltando, o texto usa frases corretas sem eles ("pelos canais oficiais da academia", "foro do domicílio do usuário") em vez de inventar ou publicar "[preencher]". Um teste garante que nenhum documento sai com marcador de preenchimento.
- **Versão** única (`VERSAO_LEGAL`, data) mostrada no topo e gravada no aceite.
- **Rotas abertas**: `tipoDeRota` ganha o tipo `"aberta"` (`/termos`, `/privacidade`): o proxy nunca redireciona, nem logado nem deslogado.
- **Cadastro**: caixa obrigatória "Li e aceito os Termos de Uso e a Política de Privacidade" (links abrem em nova aba para não perder o formulário); perfil Aluno menor ganha uma segunda caixa de autorização do responsável. A ação de servidor também valida (não só o navegador).
- **Limite honesto do aceite**: quem chamar a API pública do Supabase direto, sem a tela, cria conta sem esse registro. O registro vale para o fluxo do app.
- **Aviso**: texto técnico baseado no que o sistema faz; recomenda-se revisão de um advogado antes da abertura ao público.

## Testes

`lib/legal/*.test.ts` (estrutura, seções obrigatórias da LGPD, contato com e sem dados, sem marcadores), `lib/legal/aceite.test.ts`, `tipoDeRota`. Telas verificadas no Chromium headless (celular e computador).
