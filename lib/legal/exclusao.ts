import { ACADEMIA, blocoDeContato, type DadosDaAcademia } from "./academia";
import type { Documento } from "./tipos";

// Página pública "Excluir minha conta" (o link que a Play Store pede). Descreve o que a migration 0031
// (`excluir_minha_conta()`, `recuperar_minha_conta()` e a rotina diária `finalizar_contas_apagadas()`) e a tela do Perfil
// realmente fazem; mudou uma delas? Atualize este texto e `VERSAO_LEGAL`.
export function paginaDeExclusao(academia: DadosDaAcademia = ACADEMIA): Documento {
  return {
    slug: "excluir-conta",
    titulo: "Excluir minha conta",
    resumo:
      "Como excluir a sua conta do sistema DELARIVA SAJ, por quanto tempo dá para desistir, o que é apagado, o que a academia precisa manter e o que fazer quando a exclusão pelo app não está liberada.",
    secoes: [
      {
        id: "como-pedir",
        titulo: "1. Como excluir a conta",
        blocos: [
          {
            tipo: "p",
            texto:
              "A exclusão é feita dentro do app, por você mesmo. Esta página não recebe pedidos: ela só explica como funciona.",
          },
          {
            tipo: "lista",
            itens: [
              "Entre no sistema com o seu e-mail e a sua senha.",
              'Abra o menu Perfil e vá até o fim da página, na seção "Apagar minha conta".',
              "Digite a sua senha atual e a palavra EXCLUIR e confirme.",
              "A conta passa a ficar apagada: você continua conseguindo entrar, mas só vê um aviso com a data-limite e o botão \"Recuperar minha conta\".",
            ],
          },
          {
            tipo: "p",
            texto:
              'Você tem 30 dias para desistir. Dentro desse prazo, entre com o seu e-mail e a sua senha e toque em "Recuperar minha conta": as suas matrículas voltam e tudo continua como antes (menos as fotos, que são apagadas na hora). Passados os 30 dias, a conta é apagada para sempre, e para voltar a treinar será preciso criar uma conta nova e pedir a matrícula de novo.',
          },
          {
            tipo: "p",
            texto:
              'Esqueceu a senha? Use "Esqueci minha senha" na tela de entrada, crie uma nova e depois apague a conta.',
          },
        ],
      },
      {
        id: "o-que-apagamos",
        titulo: "2. O que é apagado",
        blocos: [
          { tipo: "p", texto: "Na hora em que você apaga a conta:" },
          {
            tipo: "lista",
            itens: [
              "as suas fotos de perfil e de capa;",
              "a sua entrada em lista de espera e os aparelhos cadastrados para receber notificações;",
              "a sua participação nas turmas e nas listas da academia: você deixa de aparecer para os outros (a academia guarda quais eram as suas matrículas só para devolvê-las se você recuperar a conta).",
            ],
          },
          {
            tipo: "p",
            texto:
              "Durante os 30 dias o restante continua guardado, para que dê para recuperar: mensagens, avaliações, graduações e os seus dados de cadastro. As suas mensagens ainda podem aparecer nas conversas em que você estava.",
          },
          { tipo: "p", texto: "Se você não recuperar a conta em 30 dias, uma rotina automática apaga para sempre:" },
          {
            tipo: "lista",
            itens: [
              "mensagens e conversas (as conversas diretas somem também para a outra pessoa);",
              "matrículas, lista de espera e vínculos com turmas e com responsáveis;",
              "avaliações e graduações registradas sobre você;",
              'nome, e-mail, telefone, data de nascimento, bio, Instagram e cidade: o nome passa a ser "Conta excluída" e os demais dados são apagados;',
              "o seu acesso: a senha deixa de valer, as sessões são encerradas e o e-mail fica livre para um novo cadastro.",
            ],
          },
        ],
      },
      {
        id: "o-que-mantemos",
        titulo: "3. O que a academia mantém",
        blocos: [
          { tipo: "p", texto: "Alguns registros ficam, sem identificar você, porque a academia precisa deles:" },
          {
            tipo: "lista",
            itens: [
              "mensalidades, pagamentos e recibos (registros financeiros), pelo prazo legal;",
              'a lista de presença das aulas já dadas, com o seu nome trocado por "Conta excluída".',
            ],
          },
        ],
      },
      {
        id: "quando-nao-da",
        titulo: "4. Quando a exclusão pelo app não está liberada",
        blocos: [
          { tipo: "p", texto: "Nestes casos o botão não aparece e o app explica o motivo:" },
          {
            tipo: "lista",
            itens: [
              "Professor ou dono: as contas da equipe são encerradas pela própria academia, porque têm turmas, avaliações e pagamentos que precisam ser repassados.",
              "Responsável com aluno menor vinculado: peça à academia para desvincular o dependente antes.",
              "Mensalidade em aberto: pague ou peça à academia para cancelar a cobrança; depois a exclusão é liberada.",
            ],
          },
          { tipo: "p", texto: "Nesses casos, e para qualquer dúvida, fale com a academia pelo contato abaixo." },
        ],
      },
      {
        id: "contato",
        titulo: "5. Contato",
        blocos: [blocoDeContato(academia)],
      },
    ],
  };
}
