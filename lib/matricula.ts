// Pedido de matrícula pelo QR do check-in: situações, resultados e textos. As regras de quem pode o quê ficam no
// banco (migration 0028); aqui só se lê o que ele devolve e se traduz para a tela.

/** Situação da pessoa diante do QR de uma turma, como `situacao_checkin` devolve. */
export const SITUACOES_CHECKIN = [
  "matriculado",
  "pode_pedir",
  "pendente",
  "recusado",
  "lista_espera",
  "turma_inativa",
  "nao_pode_pedir",
] as const;

export type SituacaoCheckin = (typeof SITUACOES_CHECKIN)[number];

/** Lê a situação vinda do banco; qualquer valor fora da lista vira null (a tela não adivinha). */
export function lerSituacao(valor: unknown): SituacaoCheckin | null {
  return SITUACOES_CHECKIN.find((s) => s === valor) ?? null;
}

type SituacaoSoComTexto = Exclude<SituacaoCheckin, "matriculado" | "pode_pedir">;

const TEXTO_DA_SITUACAO: Record<SituacaoSoComTexto, string> = {
  pendente: "Pedido enviado. Quando a academia aceitar, escaneie o QR de novo para marcar presença.",
  recusado: "Seu pedido não foi aceito. Fale com a academia.",
  lista_espera: "Você está na lista de espera desta turma. A academia avisa quando abrir vaga.",
  turma_inativa: "Esta turma não está mais ativa.",
  nao_pode_pedir: "Só alunos matriculados marcam presença por aqui.",
};

/** Texto das situações em que a tela só informa (sem botão). */
export function mensagemDaSituacao(situacao: SituacaoSoComTexto): string {
  return TEXTO_DA_SITUACAO[situacao];
}

// O Postgres devolve o código que a função levantou (`raise exception 'pedido_recusado'`) dentro da mensagem.
function acharCodigo<T extends string>(mensagem: string | null | undefined, textos: Record<T, string>): string | null {
  if (!mensagem) return null;
  const codigo = (Object.keys(textos) as T[]).find((c) => mensagem.includes(c));
  return codigo ? textos[codigo] : null;
}

const ERROS_DO_PEDIDO = {
  turma_inexistente: "Não encontramos essa turma.",
  perfil_nao_pode_pedir: "Só alunos podem pedir para entrar numa turma.",
  turma_inativa: "Esta turma não está mais ativa.",
  ja_matriculado: "Você já está matriculado nesta turma. Atualize a página para marcar presença.",
  na_lista_de_espera: "Você já está na lista de espera desta turma.",
  pedido_recusado: "Seu pedido anterior não foi aceito. Fale com a academia.",
  not_authenticated: "Sua sessão expirou. Entre de novo.",
};

/** Mensagem para o aluno quando `pedir_matricula` falha. Erro desconhecido vira texto geral, sem vazar detalhe técnico. */
export function mensagemDeErroDoPedido(mensagem: string | null | undefined): string {
  return acharCodigo(mensagem, ERROS_DO_PEDIDO) ?? "Não foi possível enviar o pedido agora. Tente novamente em instantes.";
}

const ERROS_DA_DECISAO = {
  pedido_inexistente: "Este pedido não existe mais.",
  sem_permissao: "Você não pode decidir este pedido.",
  pedido_ja_decidido: "Este pedido já foi decidido por outra pessoa.",
  not_authenticated: "Sua sessão expirou. Entre de novo.",
};

/** Mensagem para quem aprova quando `decidir_pedido` falha. */
export function mensagemDeErroDaDecisao(mensagem: string | null | undefined): string {
  return acharCodigo(mensagem, ERROS_DA_DECISAO) ?? "Não foi possível salvar a decisão. Tente novamente.";
}

/** O que `decidir_pedido` devolve. */
export type ResultadoDaDecisao = "matriculado" | "lista_espera" | "recusado";

export function lerResultado(valor: unknown): ResultadoDaDecisao | null {
  return valor === "matriculado" || valor === "lista_espera" || valor === "recusado" ? valor : null;
}

export function resumoDaDecisao(resultado: ResultadoDaDecisao, nome: string): string {
  switch (resultado) {
    case "matriculado":
      return `${nome} foi matriculado(a).`;
    case "lista_espera":
      return `Turma cheia: ${nome} entrou na lista de espera.`;
    case "recusado":
      return `Pedido de ${nome} recusado.`;
  }
}

/** Uma linha de `pedidos_pendentes`: só nome, turma e data (a função nunca devolve e-mail ou telefone). */
export type PedidoPendente = {
  pedido_id: string;
  turma_id: string;
  turma_nome: string;
  aluno_nome: string;
  aluno_menor: boolean;
  created_at: string;
};

export type GrupoDeTurma = { turmaId: string; turmaNome: string; pedidos: PedidoPendente[] };

/** Agrupa por turma (pelo id) e ordena as turmas por nome; dentro de cada uma mantém a ordem de chegada do banco. */
export function agruparPorTurma(pedidos: PedidoPendente[]): GrupoDeTurma[] {
  const porTurma = new Map<string, GrupoDeTurma>();
  for (const p of pedidos) {
    const grupo = porTurma.get(p.turma_id) ?? { turmaId: p.turma_id, turmaNome: p.turma_nome, pedidos: [] };
    grupo.pedidos.push(p);
    porTurma.set(p.turma_id, grupo);
  }
  return [...porTurma.values()].sort((a, b) => a.turmaNome.localeCompare(b.turmaNome, "pt-BR"));
}

export function textoDoContador(quantidade: number): string {
  return quantidade === 1 ? "1 pedido de matrícula" : `${quantidade} pedidos de matrícula`;
}
