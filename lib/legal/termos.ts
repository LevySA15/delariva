import { ACADEMIA, blocoDeContato, identificacaoDoControlador, textoDoForo, type DadosDaAcademia } from "./academia";
import type { Documento } from "./tipos";

// Termos de Uso do sistema. Descreve o que o sistema realmente faz (levantado no código e no banco em 14/12/2026).
// Matrícula, valores e regras de treino são da academia e ficam fora daqui. Mudou o texto de forma relevante?
// Atualize `VERSAO_LEGAL` em ./versao.ts.
export function termosDeUso(academia: DadosDaAcademia = ACADEMIA): Documento {
  return {
    slug: "termos",
    titulo: "Termos de Uso",
    resumo:
      "As regras para usar o sistema DELARIVA SAJ. Em resumo: use com respeito, mantenha a sua senha só com você e, se for menor de 18 anos, tenha a autorização de um responsável.",
    secoes: [
      {
        id: "sobre",
        titulo: "1. O que é o DELARIVA SAJ",
        blocos: [
          {
            tipo: "p",
            texto: `O DELARIVA SAJ é o sistema da academia de jiu-jitsu ${academia.nome}. Por ele você acompanha aulas e presença, graduações, mensalidades, o mural de avisos e conversas com professores e colegas, pelo navegador ou pelo aplicativo Android.`,
          },
          {
            tipo: "p",
            texto:
              "Estes termos valem para o uso do sistema. Matrícula, valores, horários e regras de treino e de conduta no tatame seguem o que foi combinado diretamente com a academia.",
          },
          { tipo: "p", texto: `${identificacaoDoControlador(academia)} mantém o sistema e é quem responde por ele.` },
        ],
      },
      {
        id: "quem-pode-usar",
        titulo: "2. Quem pode usar",
        blocos: [
          {
            tipo: "lista",
            itens: [
              "Maiores de 18 anos criam a própria conta com o perfil Aluno.",
              "Menores de 18 anos usam o perfil Aluno menor, com o conhecimento e a autorização de pelo menos um responsável legal.",
              "O responsável legal pode ter a própria conta (perfil Responsável) para acompanhar os alunos menores vinculados a ele.",
              "Os perfis Professor e Dono são concedidos pela própria academia e não podem ser escolhidos no cadastro.",
            ],
          },
          {
            tipo: "p",
            texto:
              "Ao criar a conta de um menor de 18 anos, quem faz o cadastro declara ser o responsável legal por ele ou ter a autorização do responsável legal.",
          },
        ],
      },
      {
        id: "conta",
        titulo: "3. Sua conta",
        blocos: [
          {
            tipo: "lista",
            itens: [
              "Informe dados verdadeiros e mantenha-os atualizados.",
              "A senha é pessoal. Não a compartilhe. Se suspeitar que alguém a conhece, troque-a no menu Perfil ou use “Esqueci minha senha” na tela de entrada.",
              "Cada pessoa usa a própria conta. O que for feito com a sua conta é considerado feito por você.",
              "Avise a academia se perceber uso indevido da sua conta.",
            ],
          },
        ],
      },
      {
        id: "regras",
        titulo: "4. Como usar o sistema",
        blocos: [
          { tipo: "p", texto: "Ao usar o sistema, você se compromete a:" },
          {
            tipo: "lista",
            itens: [
              "respeitar colegas, professores e funcionários nas mensagens, no mural e no seu perfil;",
              "não publicar conteúdo ofensivo, discriminatório ou ilegal, nem expor outra pessoa sem autorização (inclusive fotos de terceiros, principalmente de crianças);",
              "registrar presença (pelo QR code ou pelo professor) somente quando estiver de fato na aula, e nunca em nome de outra pessoa;",
              "não tentar acessar contas ou dados de outras pessoas, burlar as permissões do sistema, sobrecarregá-lo, copiá-lo ou analisar o seu código;",
              "não usar o sistema para propaganda ou mensagens em massa.",
            ],
          },
        ],
      },
      {
        id: "conteudo",
        titulo: "5. O que você publica",
        blocos: [
          {
            tipo: "p",
            texto:
              "Fotos, bio, mensagens e outros conteúdos que você coloca no sistema continuam sendo seus. Ao publicá-los, você autoriza o sistema a guardá-los e mostrá-los às pessoas que, pelas regras do sistema, podem vê-los: por exemplo, colegas de turma e professores veem seu nome, foto e perfil, e as mensagens diretas só são vistas por quem participa da conversa.",
          },
          {
            tipo: "p",
            texto:
              "As fotos de perfil e de capa ficam em um endereço público, como explica a Política de Privacidade. Publique apenas o que você aceita que seja visto por quem tiver o link.",
          },
          {
            tipo: "p",
            texto:
              "A academia pode remover conteúdo que descumpra estes termos e, se necessário, suspender a conta.",
          },
        ],
      },
      {
        id: "mensalidades",
        titulo: "6. Mensalidades e pagamentos",
        blocos: [
          {
            tipo: "p",
            texto:
              "O sistema registra as cobranças, mostra valor, vencimento e situação (pago, pendente ou atrasado) e exibe a chave Pix da academia. O pagamento é feito fora do sistema, diretamente à academia. O sistema não recebe nem guarda dados de cartão.",
          },
          {
            tipo: "p",
            texto:
              "A confirmação de que um pagamento foi recebido é da academia. O botão de avisar pagamento apenas notifica a academia: ele não quita a mensalidade por si só.",
          },
          {
            tipo: "p",
            texto:
              "Valores, descontos, prazos e consequências de atraso seguem o combinado com a academia. O sistema pode gerar recibos dos pagamentos registrados pela academia.",
          },
        ],
      },
      {
        id: "notificacoes",
        titulo: "7. Avisos e notificações",
        blocos: [
          {
            tipo: "p",
            texto:
              "O sistema pode enviar lembretes de aula, lembretes de mensalidade e avisos da academia, dentro do próprio sistema e como notificações no aparelho (aplicativo Android). Para parar de receber notificações no aparelho, desative-as nas configurações do Android ou desinstale o aplicativo.",
          },
        ],
      },
      {
        id: "disponibilidade",
        titulo: "8. Disponibilidade e mudanças no sistema",
        blocos: [
          {
            tipo: "p",
            texto:
              "Fazemos o possível para manter o sistema no ar, mas ele pode ficar indisponível por manutenção, falha de internet ou falha dos serviços que usamos. Recursos podem ser criados, alterados ou removidos.",
          },
          {
            tipo: "p",
            texto:
              "Mesmo que o sistema esteja fora do ar, aulas e cobranças seguem o combinado com a academia. O sistema é uma ferramenta de gestão: não substitui a orientação dos professores nem a de profissionais de saúde.",
          },
        ],
      },
      {
        id: "responsabilidade",
        titulo: "9. Responsabilidade",
        blocos: [
          {
            tipo: "p",
            texto:
              "Adotamos medidas razoáveis para manter os dados corretos e protegidos, mas o sistema é oferecido como está. Na medida permitida pela lei, a academia não responde por danos causados por uso indevido da conta por culpa do usuário (como senha compartilhada) nem por falhas de internet ou de serviços de terceiros fora do seu controle.",
          },
          {
            tipo: "p",
            texto:
              "Nada nestes termos afasta direitos garantidos por lei, como os do Código de Defesa do Consumidor.",
          },
        ],
      },
      {
        id: "encerramento",
        titulo: "10. Suspensão e encerramento da conta",
        blocos: [
          {
            tipo: "p",
            texto:
              "A academia pode suspender ou encerrar contas que descumpram estes termos ou que coloquem a segurança do sistema ou de outras pessoas em risco.",
          },
          {
            tipo: "p",
            texto:
              "Você pode pedir o encerramento da conta e a exclusão dos seus dados a qualquer momento, como explica a Política de Privacidade.",
          },
        ],
      },
      {
        id: "privacidade",
        titulo: "11. Seus dados pessoais",
        blocos: [
          {
            tipo: "p",
            texto:
              "O tratamento dos seus dados pessoais está explicado na Política de Privacidade, que faz parte destes termos. Leia-a com atenção, principalmente se for cadastrar um menor de idade.",
          },
        ],
      },
      {
        id: "mudancas",
        titulo: "12. Mudanças nestes termos",
        blocos: [
          {
            tipo: "p",
            texto:
              "Podemos atualizar estes termos. A versão em vigor é a publicada nesta página, com a data no topo. Em mudanças relevantes, avisaremos pelos canais do sistema ou da academia. Se você não concordar com a nova versão, pode pedir o encerramento da conta.",
          },
        ],
      },
      {
        id: "lei-e-foro",
        titulo: "13. Lei aplicável e foro",
        blocos: [{ tipo: "p", texto: textoDoForo(academia) }],
      },
      {
        id: "contato",
        titulo: "14. Contato",
        blocos: [blocoDeContato(academia)],
      },
    ],
  };
}
