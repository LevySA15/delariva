// "Baixar meus dados" (acesso e portabilidade, LGPD): monta o arquivo com tudo o que é DA PRÓPRIA pessoa.
// Este módulo é puro (sem banco, sem Next): recebe as linhas já buscadas e devolve o objeto que vira JSON.
// As consultas ficam em lib/queries/meus-dados.ts; a página e a rota de download, em app/(app)/perfil/meus-dados.

import { ROLE_LABELS } from "@/lib/domain";
import { hojeISO } from "@/lib/datas";
import type { Database } from "@/lib/supabase/database.types";

type PerfilLinha = Database["public"]["Tables"]["profiles"]["Row"];

/** O PostgREST devolve no máximo 1000 linhas por consulta. */
export const TAMANHO_DA_PAGINA = 1000;

type RespostaDaPagina<T> = { data: T[] | null; error: { message: string } | null };

/**
 * Busca tudo, página por página (`de`/`ate` são índices inclusivos, como em `.range`), até vir uma página menor
 * que o tamanho. Um arquivo de "todos os meus dados" que corta o chat em silêncio seria pior que não ter:
 * se qualquer página falhar, a exportação inteira falha com a mensagem do banco.
 */
export async function paginar<T>(
  buscarPagina: (de: number, ate: number) => PromiseLike<RespostaDaPagina<T>>,
  tamanho: number = TAMANHO_DA_PAGINA,
): Promise<T[]> {
  const tudo: T[] = [];
  for (let de = 0; ; de += tamanho) {
    const { data, error } = await buscarPagina(de, de + tamanho - 1);
    if (error) throw new Error(error.message);
    const pagina = data ?? [];
    tudo.push(...pagina);
    if (pagina.length < tamanho) return tudo;
  }
}

/** Nome do arquivo para baixar; a data é a de Brasília (depois das 21h o UTC já é o dia seguinte). */
export function nomeDoArquivo(agora: Date = new Date()): string {
  return `delariva-meus-dados-${hojeISO(agora)}.json`;
}

/** O que as consultas devolvem, já com os nomes (turma etc.) no lugar dos ids. */
export type DadosBrutos = {
  perfil: PerfilLinha;
  vinculos: { relacao: "responsável" | "dependente"; nome: string | null; desde: string }[];
  matriculas: { turma: string; ativo: boolean; desde: string }[];
  turmasQueLeciona: string[];
  listaDeEspera: { turma: string; desde: string }[];
  pedidosDeMatricula: { turma: string; situacao: string; pedidoEm: string; decididoEm: string | null }[];
  // `data` é nula quando o sistema não deixa mais a pessoa ler a aula (ex.: ela saiu da turma).
  presencas: { data: string | null; turma: string; presente: boolean; registradaEm: string }[];
  graduacoes: { data: string; categoria: string; faixa: string; grau: number; observacao: string | null }[];
  avaliacoes: {
    data: string;
    notaGeral: number | null;
    comentario: string | null;
    criterios: { criterio: string; nota: number }[];
  }[];
  mensalidades: {
    referencia: string;
    tipo: string;
    descricao: string | null;
    valor: number;
    situacao: string;
    vencimento: string | null;
    pagoEm: string | null;
    formaDePagamento: string | null;
  }[];
  mensagensDeTurma: { turma: string; mensagem: string; em: string }[];
  mensagensDiretas: { mensagem: string; em: string }[];
  avisosNoMural: { titulo: string; mensagem: string; em: string }[];
  aparelhos: { plataforma: string; desde: string }[];
  pagamentosRecebidos: {
    referencia: string;
    valor: number;
    situacao: string;
    pagoEm: string | null;
    formaDePagamento: string | null;
  }[];
};

const NAO_INCLUI = [
  "Mensagens escritas por outras pessoas e dados pessoais de outras pessoas (telefone, e-mail, nascimento de colegas, alunos ou professores).",
  "Avaliações que um professor escreveu sobre alunos: elas são dados do aluno avaliado, não de quem avaliou.",
  "Dados de dependentes: quem exerce os direitos de um menor é o responsável, pelo perfil do dependente; aqui entra só o vínculo.",
  "O código de identificação do aparelho que recebe notificações (aparece só a plataforma e a data).",
  "O histórico de notificações enviadas pelo sistema: o sistema ainda não permite que cada pessoa leia o próprio histórico, e ele repete textos de mensagens de outras pessoas.",
  "Mensagens que você escreveu no chat de turmas em que você não está mais matriculado ou não leciona mais: o sistema só mostra o chat de uma turma a quem participa dela hoje.",
];

function emOrdem<T>(itens: T[], chave: (item: T) => string): T[] {
  return [...itens].sort((a, b) => chave(a).localeCompare(chave(b)));
}

export function montarExportacao(dados: DadosBrutos, agora: Date = new Date()) {
  const { perfil } = dados;

  return {
    sobre: {
      sistema: "DELARIVA SAJ",
      formato: 1,
      gerado_em: agora.toISOString(),
      conta: { id: perfil.id, email: perfil.email },
      descricao:
        "Cópia dos dados pessoais que o sistema guarda sobre esta conta (LGPD, art. 18). Datas no formato AAAA-MM-DD; horários em UTC.",
      nao_inclui: NAO_INCLUI,
    },
    perfil: {
      nome: perfil.full_name,
      email: perfil.email,
      telefone: perfil.phone,
      data_de_nascimento: perfil.birth_date,
      tipo_de_conta: ROLE_LABELS[perfil.role],
      categoria_de_faixa: perfil.faixa_categoria,
      bio: perfil.bio,
      instagram: perfil.instagram,
      cidade: perfil.cidade,
      data_de_entrada: perfil.data_entrada,
      foto: perfil.avatar_url,
      capa: perfil.cover_url,
      desconto_percentual: perfil.desconto_percentual,
      dia_de_vencimento: perfil.dia_vencimento,
      recebe_pagamento: perfil.recebe_pagamento,
      criado_em: perfil.created_at,
      atualizado_em: perfil.updated_at,
    },
    vinculos_familiares: emOrdem(dados.vinculos, (v) => v.desde).map((v) => ({
      relacao: v.relacao,
      nome: v.nome,
      desde: v.desde,
    })),
    turmas: emOrdem(dados.matriculas, (m) => m.desde).map((m) => ({
      turma: m.turma,
      matricula_ativa: m.ativo,
      matriculado_em: m.desde,
    })),
    turmas_que_leciona: [...dados.turmasQueLeciona].sort((a, b) => a.localeCompare(b)),
    lista_de_espera: emOrdem(dados.listaDeEspera, (l) => l.desde).map((l) => ({ turma: l.turma, desde: l.desde })),
    pedidos_de_matricula: emOrdem(dados.pedidosDeMatricula, (p) => p.pedidoEm).map((p) => ({
      turma: p.turma,
      situacao: p.situacao,
      pedido_em: p.pedidoEm,
      decidido_em: p.decididoEm,
    })),
    presencas: emOrdem(dados.presencas, (p) => p.data ?? "").map((p) => ({
      data: p.data,
      turma: p.turma,
      presente: p.presente,
      registrada_em: p.registradaEm,
    })),
    graduacoes: emOrdem(dados.graduacoes, (g) => g.data).map((g) => ({
      data: g.data,
      categoria: g.categoria,
      faixa: g.faixa,
      grau: g.grau,
      observacao: g.observacao,
    })),
    avaliacoes: emOrdem(dados.avaliacoes, (a) => a.data).map((a) => ({
      data: a.data,
      nota_geral: a.notaGeral,
      comentario: a.comentario,
      criterios: a.criterios.map((c) => ({ criterio: c.criterio, nota: c.nota })),
    })),
    mensalidades: emOrdem(dados.mensalidades, (m) => m.referencia).map((m) => ({
      referencia: m.referencia,
      tipo: m.tipo,
      descricao: m.descricao,
      valor: m.valor,
      situacao: m.situacao,
      vencimento: m.vencimento,
      pago_em: m.pagoEm,
      forma_de_pagamento: m.formaDePagamento,
    })),
    mensagens_escritas: {
      turma: emOrdem(dados.mensagensDeTurma, (m) => m.em).map((m) => ({ turma: m.turma, mensagem: m.mensagem, em: m.em })),
      diretas: emOrdem(dados.mensagensDiretas, (m) => m.em).map((m) => ({ mensagem: m.mensagem, em: m.em })),
      mural: emOrdem(dados.avisosNoMural, (m) => m.em).map((m) => ({ titulo: m.titulo, mensagem: m.mensagem, em: m.em })),
    },
    aparelhos_com_notificacao: emOrdem(dados.aparelhos, (a) => a.desde).map((a) => ({
      plataforma: a.plataforma,
      desde: a.desde,
    })),
    pagamentos_recebidos: emOrdem(dados.pagamentosRecebidos, (p) => p.referencia).map((p) => ({
      referencia: p.referencia,
      valor: p.valor,
      situacao: p.situacao,
      pago_em: p.pagoEm,
      forma_de_pagamento: p.formaDePagamento,
    })),
  };
}

export type ArquivoMeusDados = ReturnType<typeof montarExportacao>;

export type LinhaDoResumo = { grupo: string; rotulo: string; quantidade: number };

/** O que existe no arquivo, para a página mostrar antes de baixar. Só entram os grupos com registros. */
export function resumoDoArquivo(arquivo: ArquivoMeusDados): LinhaDoResumo[] {
  const mensagens =
    arquivo.mensagens_escritas.turma.length +
    arquivo.mensagens_escritas.diretas.length +
    arquivo.mensagens_escritas.mural.length;

  const grupos: LinhaDoResumo[] = [
    { grupo: "vinculos", rotulo: "Vínculos familiares", quantidade: arquivo.vinculos_familiares.length },
    { grupo: "turmas", rotulo: "Turmas e matrículas", quantidade: arquivo.turmas.length },
    { grupo: "leciona", rotulo: "Turmas em que você leciona", quantidade: arquivo.turmas_que_leciona.length },
    { grupo: "espera", rotulo: "Lista de espera", quantidade: arquivo.lista_de_espera.length },
    { grupo: "pedidos", rotulo: "Pedidos de matrícula", quantidade: arquivo.pedidos_de_matricula.length },
    { grupo: "presencas", rotulo: "Presenças", quantidade: arquivo.presencas.length },
    { grupo: "graduacoes", rotulo: "Graduações", quantidade: arquivo.graduacoes.length },
    { grupo: "avaliacoes", rotulo: "Avaliações", quantidade: arquivo.avaliacoes.length },
    { grupo: "mensalidades", rotulo: "Mensalidades", quantidade: arquivo.mensalidades.length },
    { grupo: "mensagens", rotulo: "Mensagens que você escreveu", quantidade: mensagens },
    { grupo: "aparelhos", rotulo: "Aparelhos com notificação", quantidade: arquivo.aparelhos_com_notificacao.length },
    { grupo: "pagamentos", rotulo: "Pagamentos recebidos", quantidade: arquivo.pagamentos_recebidos.length },
  ];

  return grupos.filter((g) => g.quantidade > 0);
}
