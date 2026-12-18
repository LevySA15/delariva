// "Primeiros passos" do dono: o que falta para a academia começar a funcionar de verdade.
// Regra pura (sem banco): recebe contagens e devolve a lista de passos com o que já está feito.
// As contagens vêm de lib/queries/primeiros-passos.ts; o cartão fica na tela inicial do dono e some quando
// todos os passos obrigatórios estão feitos.

export type ContagensDaAcademia = {
  pixConfigurado: boolean;
  planosAtivos: number;
  turmasAtivas: number;
  professores: number;
  matriculasAtivas: number;
  mensalidades: number;
  /** Para o passo dos alunos levar direto ao QR code da turma. */
  primeiraTurmaId: string | null;
};

export type PassoId = "pix" | "planos" | "turmas" | "professores" | "alunos" | "mensalidades";

export type Passo = {
  id: PassoId;
  titulo: string;
  descricao: string;
  href: string;
  feito: boolean;
  /** Passo opcional não conta no progresso nem impede o cartão de sumir. */
  opcional: boolean;
};

export type PrimeirosPassos = {
  passos: Passo[];
  /** Obrigatórios feitos. */
  feitos: number;
  /** Obrigatórios no total. */
  total: number;
  completo: boolean;
  /** Primeiro obrigatório que falta (o cartão destaca esse). */
  proximoId: PassoId | null;
};

export function montarPrimeirosPassos(c: ContagensDaAcademia): PrimeirosPassos {
  const passos: Passo[] = [
    {
      id: "pix",
      titulo: "Cadastrar a chave Pix",
      descricao: "É a chave que o aluno vê na hora de pagar a mensalidade.",
      href: "/configuracoes/financeiro",
      feito: c.pixConfigurado,
      opcional: false,
    },
    {
      id: "planos",
      titulo: "Criar os planos",
      descricao: "Por exemplo, Plano Adulto e Plano Infantil, cada um com o valor mensal.",
      href: "/financeiro/planos",
      feito: c.planosAtivos > 0,
      opcional: false,
    },
    {
      id: "turmas",
      titulo: "Criar a primeira turma",
      descricao: "Defina os dias e o horário da aula. Depois, na página da turma, você escolhe os professores.",
      href: "/aulas/nova",
      feito: c.turmasAtivas > 0,
      opcional: false,
    },
    {
      id: "professores",
      titulo: "Cadastrar os professores",
      descricao:
        "Quem dá aula cria a própria conta pelo cadastro; depois você muda o perfil dela para Professor em Usuários.",
      href: "/configuracoes/usuarios",
      feito: c.professores > 0,
      opcional: true,
    },
    {
      id: "alunos",
      titulo: "Colocar os alunos nas turmas",
      descricao:
        "Imprima o QR code da turma: o aluno escaneia, cria a conta e pede matrícula. Você ou o professor aceita em Pedidos.",
      href: c.primeiraTurmaId ? `/aulas/${c.primeiraTurmaId}/qrcode` : "/aulas",
      feito: c.matriculasAtivas > 0,
      opcional: false,
    },
    {
      id: "mensalidades",
      titulo: "Lançar a mensalidade de cada aluno",
      descricao:
        "Lance a primeira de cada aluno. A partir daí, no dia 1º de cada mês o sistema repete sozinho para quem já tem uma.",
      href: "/financeiro/nova",
      feito: c.mensalidades > 0,
      opcional: false,
    },
  ];

  const obrigatorios = passos.filter((p) => !p.opcional);
  const feitos = obrigatorios.filter((p) => p.feito).length;

  return {
    passos,
    feitos,
    total: obrigatorios.length,
    completo: feitos === obrigatorios.length,
    proximoId: obrigatorios.find((p) => !p.feito)?.id ?? null,
  };
}
