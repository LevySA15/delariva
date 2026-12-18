import { ACADEMIA, blocoDeContato, blocoDoEncarregado, identificacaoDoControlador, type DadosDaAcademia } from "./academia";
import type { Documento } from "./tipos";

// Política de Privacidade (LGPD). Cada afirmação aqui foi conferida no código e no banco em 14/12/2026:
// colunas de `profiles` e demais tabelas (migrations), regras de acesso (RLS), bucket público `avatars` (0006),
// função de push (supabase/functions/send-push), e-mail do Auth por SMTP do Gmail, projeto Supabase em us-west-2 (Oregon),
// nenhuma ferramenta de análise/rastreamento no código. Mudou o sistema (novo dado, novo fornecedor, bucket privado)?
// Atualize este texto e `VERSAO_LEGAL` em ./versao.ts.
export function politicaDePrivacidade(academia: DadosDaAcademia = ACADEMIA): Documento {
  return {
    slug: "privacidade",
    titulo: "Política de Privacidade",
    resumo:
      "Como o sistema DELARIVA SAJ trata os seus dados pessoais: o que coleta, para quê, com quem compartilha, por quanto tempo guarda e como você exerce os seus direitos.",
    secoes: [
      {
        id: "quem-somos",
        titulo: "1. Quem é o responsável pelos seus dados",
        blocos: [
          {
            tipo: "p",
            texto: `${identificacaoDoControlador(academia)} é a controladora dos dados pessoais tratados no sistema DELARIVA SAJ, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).`,
          },
          {
            tipo: "p",
            texto:
              "Esta política explica, em linguagem simples, quais dados o sistema coleta, para quê, com quem são compartilhados e quais são os seus direitos. Ela vale em conjunto com os Termos de Uso.",
          },
        ],
      },
      {
        id: "dados-coletados",
        titulo: "2. Quais dados coletamos",
        blocos: [
          {
            tipo: "tabela",
            colunas: ["Tipo", "Exemplos", "De onde vêm"],
            linhas: [
              [
                "Cadastro",
                "nome completo, e-mail, telefone (opcional), data de nascimento (obrigatória para aluno menor) e perfil (aluno, aluno menor, responsável, professor ou dono)",
                "De você, ao se cadastrar e ao editar o perfil; a academia concede os perfis de professor e dono",
              ],
              [
                "Perfil",
                "foto, imagem de capa, bio, cidade, Instagram e data de entrada na academia",
                "De você",
              ],
              [
                "Vida na academia",
                "turmas e matrículas, lista de espera, presenças e check-ins por QR code, graduações (faixas e graus) e avaliações feitas por professores",
                "De você, dos professores e da academia",
              ],
              [
                "Financeiro",
                "plano, mensalidades (valor, vencimento e situação), desconto, avisos de pagamento e recibos; para quem recebe da academia, os pagamentos registrados",
                "Da academia e de você, ao avisar um pagamento",
              ],
              [
                "Comunicação",
                "mensagens do chat da turma e mensagens diretas, avisos do mural, notificações enviadas e marcação de leitura",
                "De você e de quem conversa com você",
              ],
              [
                "Vínculos",
                "ligação entre um responsável e um aluno menor",
                "Da academia, que faz o vínculo em Configurações",
              ],
              [
                "Técnicos",
                "código do aparelho para notificações no Android, cookies de sessão (login) e registros de acesso dos servidores",
                "Do seu aparelho e do próprio sistema",
              ],
            ],
          },
          {
            tipo: "p",
            texto:
              "Não pedimos CPF, endereço, dados de saúde, biometria nem dados de cartão. A chave Pix que aparece para pagamento é a da academia, não a sua. Sua senha não é guardada em texto: ela fica protegida pelo serviço de autenticação.",
          },
        ],
      },
      {
        id: "finalidades",
        titulo: "3. Para que usamos os dados e em que base legal",
        blocos: [
          {
            tipo: "tabela",
            colunas: ["Para quê", "Dados", "Base legal (LGPD)"],
            linhas: [
              [
                "Criar e manter a sua conta, permitir o login e recuperar a senha",
                "Cadastro e técnicos",
                "Execução de contrato (art. 7º, V)",
              ],
              [
                "Gerir aulas, turmas, presenças, graduações e avaliações, e acompanhar a frequência (por exemplo, lembrar quem está há dias sem treinar)",
                "Cadastro e vida na academia",
                "Execução de contrato (art. 7º, V)",
              ],
              [
                "Registrar e cobrar mensalidades, emitir recibos e controlar pagamentos",
                "Financeiro e cadastro",
                "Execução de contrato (art. 7º, V) e cumprimento de obrigação legal ou regulatória (art. 7º, II)",
              ],
              [
                "Perfil social, fotos, mural e chat",
                "Perfil e comunicação",
                "Consentimento (art. 7º, I), que você dá ao publicar",
              ],
              [
                "Lembretes de aula e de mensalidade, avisos da academia e e-mails do sistema",
                "Cadastro, vida na academia, financeiro e técnicos",
                "Execução de contrato (art. 7º, V); para notificações no aparelho, também o seu consentimento ao permiti-las no Android",
              ],
              [
                "Segurança do sistema e prevenção a fraude e a uso indevido",
                "Técnicos",
                "Legítimo interesse (art. 7º, IX)",
              ],
              [
                "Contas de menores de 18 anos",
                "Todos os acima, apenas o necessário",
                "Consentimento específico de pelo menos um dos pais ou do responsável legal, no melhor interesse do menor (art. 14)",
              ],
            ],
          },
          {
            tipo: "p",
            texto: "Não usamos os seus dados para publicidade e não os vendemos.",
          },
        ],
      },
      {
        id: "compartilhamento",
        titulo: "4. Quem vê os seus dados",
        blocos: [
          { tipo: "p", texto: "Dentro do sistema, conforme o perfil de cada pessoa:" },
          {
            tipo: "lista",
            itens: [
              "Você vê os seus próprios dados.",
              "O dono da academia vê os dados de todos os usuários, para administrar a academia.",
              "Professores veem os dados dos alunos das suas turmas (presenças, graduação, avaliações e contato) e dos colegas professores.",
              "Colegas de turma veem, nas telas do sistema, o seu nome, foto, bio, cidade, Instagram, faixa e há quanto tempo você está na academia. Todos os participantes de uma turma leem o chat da turma.",
              "Responsáveis veem os dados dos alunos menores vinculados a eles, incluindo telefone, data de nascimento, presenças, graduação e mensalidades.",
              "Mensagens diretas são vistas somente por quem participa da conversa.",
              "Quem administra tecnicamente o banco de dados do sistema pode ter acesso técnico aos dados, apenas para manutenção, correções e segurança.",
            ],
          },
          { tipo: "p", texto: "Empresas que ajudam a operar o sistema (operadores):" },
          {
            tipo: "tabela",
            colunas: ["Empresa", "Para quê", "Onde ficam os servidores"],
            linhas: [
              [
                "Supabase",
                "Banco de dados, autenticação (login) e armazenamento das fotos",
                "Estados Unidos (Oregon)",
              ],
              ["Vercel", "Hospedagem do site e do aplicativo", "Exterior, principalmente Estados Unidos"],
              ["Google (Firebase Cloud Messaging)", "Entrega das notificações no Android", "Exterior"],
              [
                "Google (Gmail)",
                "Envio dos e-mails de confirmação de conta e de recuperação de senha",
                "Exterior",
              ],
            ],
          },
          {
            tipo: "p",
            texto:
              "Não vendemos nem alugamos os seus dados e não os compartilhamos para publicidade. Podemos compartilhar dados se a lei ou uma ordem de autoridade exigir.",
          },
        ],
      },
      {
        id: "transferencia-internacional",
        titulo: "5. Dados fora do Brasil",
        blocos: [
          {
            tipo: "p",
            texto:
              "As empresas acima usam servidores fora do Brasil, principalmente nos Estados Unidos. Isso é necessário para o sistema funcionar. Ao aceitar estes documentos no cadastro, você consente com essa transferência internacional de dados (LGPD, art. 33).",
          },
        ],
      },
      {
        id: "fotos-publicas",
        titulo: "6. Fotos de perfil e de capa",
        blocos: [
          {
            tipo: "p",
            texto:
              "As fotos de perfil e de capa ficam guardadas em um endereço público: quem tiver o link direto da imagem consegue abri-la, mesmo sem ter conta. Dentro do sistema o link só aparece para quem pode ver o seu perfil, mas abri-lo não exige login.",
          },
          {
            tipo: "p",
            texto:
              "Por isso, escolha fotos que você aceita que outras pessoas vejam. Para menores de 18 anos, a escolha da foto deve ser do responsável legal.",
          },
        ],
      },
      {
        id: "criancas-e-adolescentes",
        titulo: "7. Crianças e adolescentes",
        blocos: [
          {
            tipo: "p",
            texto:
              "Menores de 18 anos só podem ter conta com o conhecimento e a autorização de pelo menos um responsável legal (LGPD, art. 14). Ao cadastrar um menor, quem faz o cadastro declara ser o responsável legal ou ter a autorização dele.",
          },
          {
            tipo: "p",
            texto:
              "Tratamos os dados de menores apenas no que é necessário para as aulas e para a gestão da academia, sempre no melhor interesse do menor. O responsável vinculado pode acompanhar os dados do menor e pedir a correção ou a exclusão deles a qualquer momento, pelos canais de contato abaixo.",
          },
          {
            tipo: "p",
            texto:
              "Professores e o dono da academia veem os dados dos menores das suas turmas. Nas telas do sistema, colegas de turma veem apenas nome, foto e informações de perfil, e as fotos seguem a regra do endereço público descrita acima.",
          },
        ],
      },
      {
        id: "retencao",
        titulo: "8. Por quanto tempo guardamos os dados",
        blocos: [
          {
            tipo: "p",
            texto:
              "Guardamos os dados enquanto a conta existir e for necessário para as finalidades acima. A conta que você apaga fica guardada por 30 dias, para que você possa recuperá-la se mudar de ideia; passado esse prazo, apagamos ou anonimizamos os dados, exceto os que a lei obriga a manter (como registros financeiros) ou que sejam necessários para a defesa em processos, pelo prazo legal.",
          },
        ],
      },
      {
        id: "direitos",
        titulo: "9. Seus direitos",
        blocos: [
          { tipo: "p", texto: "Pela LGPD (art. 18), você pode pedir a qualquer momento:" },
          {
            tipo: "lista",
            itens: [
              "a confirmação de que tratamos os seus dados e o acesso a eles;",
              "a correção de dados incompletos, inexatos ou desatualizados;",
              "a anonimização, o bloqueio ou a eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei;",
              "a portabilidade dos dados;",
              "a eliminação dos dados tratados com base no seu consentimento;",
              "informação sobre com quem compartilhamos os seus dados;",
              "informação sobre a possibilidade de não consentir e sobre as consequências disso;",
              "a revogação do consentimento.",
            ],
          },
          {
            tipo: "p",
            texto:
              "Parte disso você faz sozinho no sistema: editar o perfil, trocar a senha, ver e baixar uma cópia dos seus dados (menu Perfil, seção \"Meus dados\"; o arquivo informa o que ele não inclui, como dados de outras pessoas) e apagar a sua conta (menu Perfil, seção \"Apagar minha conta\"; você tem 30 dias para recuperá-la e depois ela é apagada para sempre; o passo a passo está em /excluir-conta). Se a exclusão pelo app não estiver liberada (conta de professor ou de dono, responsável com aluno menor vinculado ou mensalidade em aberto) e para o resto, fale com a academia pelos canais de contato abaixo. Respondemos em até 15 dias. Se não ficar satisfeito, você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD). No caso de menores, os direitos são exercidos pelo responsável legal.",
          },
        ],
      },
      {
        id: "seguranca",
        titulo: "10. Como protegemos os dados",
        blocos: [
          {
            tipo: "lista",
            itens: [
              "a conexão com o sistema é protegida (HTTPS);",
              "as senhas ficam protegidas pelo serviço de autenticação;",
              "o banco de dados aplica regras de acesso por perfil, para que cada pessoa alcance somente o que o seu perfil permite;",
              "o acesso técnico aos dados é restrito.",
            ],
          },
          {
            tipo: "p",
            texto:
              "Nenhum sistema é totalmente imune a falhas. Se ocorrer um incidente de segurança que possa trazer risco relevante a você, comunicaremos você e a ANPD, como a lei determina (art. 48).",
          },
        ],
      },
      {
        id: "cookies",
        titulo: "11. Cookies e rastreamento",
        blocos: [
          {
            tipo: "p",
            texto:
              "Usamos apenas cookies essenciais, que mantêm você conectado depois do login. Não usamos cookies de publicidade nem ferramentas de análise ou de rastreamento de terceiros.",
          },
        ],
      },
      {
        id: "mudancas",
        titulo: "12. Mudanças nesta política",
        blocos: [
          {
            tipo: "p",
            texto:
              "Podemos atualizar esta política. A versão em vigor é a publicada nesta página, com a data no topo. Em mudanças relevantes, avisaremos pelos canais do sistema ou da academia.",
          },
        ],
      },
      {
        id: "contato",
        titulo: "13. Contato e encarregado",
        blocos: [blocoDeContato(academia), blocoDoEncarregado(academia)],
      },
    ],
  };
}
