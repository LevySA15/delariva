// Regras da exclusão de conta que não dependem de Supabase nem de Next: a palavra de confirmação, o que cada motivo de
// bloqueio diz à pessoa e quais arquivos de foto apagar. Ficam aqui para serem testadas direto (mesmo estilo de `senha.ts`).

/** Palavra que a pessoa digita para confirmar. */
export const PALAVRA_DE_CONFIRMACAO = "EXCLUIR";

/** Aceita a palavra em qualquer caixa e com espaços nas pontas: o teclado do celular capitaliza e põe espaço sozinho. */
export function confirmacaoValida(texto: unknown): boolean {
  return typeof texto === "string" && texto.trim().toUpperCase() === PALAVRA_DE_CONFIRMACAO;
}

/** Códigos que `motivo_bloqueio_exclusao()` (migration 0029) devolve, mais "desconhecido" para o que o app não conhece. */
export type MotivoDeBloqueio = "equipe" | "dependentes" | "mensalidade_aberta" | "desconhecido";

const MOTIVOS_DO_BANCO = ["equipe", "dependentes", "mensalidade_aberta"] as const;

/**
 * `null` quando a exclusão está liberada (o banco devolveu nulo ou vazio). Um código que o app não conhece BLOQUEIA
 * ("desconhecido"): se o banco ganhar um motivo novo, um app antigo nunca libera a exclusão por engano.
 */
export function interpretarMotivo(valor: unknown): MotivoDeBloqueio | null {
  if (valor === null || valor === undefined || valor === "") return null;
  return (MOTIVOS_DO_BANCO as readonly unknown[]).includes(valor) ? (valor as MotivoDeBloqueio) : "desconhecido";
}

const MENSAGENS_DE_BLOQUEIO: Record<MotivoDeBloqueio, string> = {
  equipe: "Contas de professor e de dono são encerradas pela academia. Fale com a academia para pedir a exclusão.",
  dependentes:
    "Sua conta está ligada a um aluno menor. Peça à academia para desvincular o dependente antes de excluir a conta.",
  mensalidade_aberta:
    "Você tem mensalidade em aberto. Pague ou peça à academia para cancelar a cobrança; depois a exclusão fica liberada.",
  desconhecido: "Não foi possível liberar a exclusão agora. Fale com a academia.",
};

export function mensagemDeBloqueio(motivo: MotivoDeBloqueio): string {
  return MENSAGENS_DE_BLOQUEIO[motivo];
}

/**
 * Caminhos, dentro do bucket `avatars`, das fotos da pessoa (`<id>/avatar.png`, `<id>/cover.jpg`...) a partir dos nomes
 * que o storage listou na pasta dela. Nomes com barra, vazios ou "."/".." ficam de fora: nada sai da pasta da pessoa.
 */
export function caminhosDasFotos(userId: string, nomes: readonly string[]): string[] {
  return nomes
    .filter((nome) => nome !== "" && nome !== "." && nome !== ".." && !nome.includes("/"))
    .map((nome) => `${userId}/${nome}`);
}

/** Começo do texto da exceção que `excluir_minha_conta()` levanta quando recusa; depois dele vem o código do motivo. */
export const MENSAGEM_ERRO_PREFIXO = "conta_nao_pode_ser_excluida:";

/** Motivo de bloqueio que a função do banco informou no erro, ou `null` se o erro é de outra natureza. */
export function motivoDoErro(mensagem: string | undefined): MotivoDeBloqueio | null {
  if (!mensagem?.startsWith(MENSAGEM_ERRO_PREFIXO)) return null;
  return interpretarMotivo(mensagem.slice(MENSAGEM_ERRO_PREFIXO.length)) ?? "desconhecido";
}

/**
 * Quantos dias a pessoa tem para recuperar a conta que apagou. A migration 0031 faz a mesma conta
 * (`prazo_para_recuperar_conta()`); `lib/contas-excluidas.test.ts` confere que os dois dizem o mesmo número.
 */
export const PRAZO_PARA_RECUPERAR_EM_DIAS = 30;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Último instante em que dá para recuperar, a partir de `profiles.excluida_em` (o instante em que a pessoa apagou). */
export function limiteParaRecuperar(excluidaEm: string): Date {
  return new Date(new Date(excluidaEm).getTime() + PRAZO_PARA_RECUPERAR_EM_DIAS * MS_POR_DIA);
}

export type SituacaoDaRecuperacao = { podeRecuperar: boolean; limite: Date; diasRestantes: number };

/** Igual ao banco: recupera só ANTES do limite. `diasRestantes` arredonda para cima, então 23 horas ainda é "1 dia". */
export function situacaoDaRecuperacao(excluidaEm: string, agora: Date = new Date()): SituacaoDaRecuperacao {
  const limite = limiteParaRecuperar(excluidaEm);
  const restante = limite.getTime() - agora.getTime();
  return { podeRecuperar: restante > 0, limite, diasRestantes: Math.max(0, Math.ceil(restante / MS_POR_DIA)) };
}

export function rotuloDeDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/** Texto da exceção que `recuperar_minha_conta()` levanta quando não dá mais (prazo vencido, já anonimizada ou nunca apagada). */
export const ERRO_NAO_RECUPERAVEL = "conta_nao_recuperavel";

export function prazoDeRecuperacaoAcabou(mensagem: string | undefined): boolean {
  return mensagem?.includes(ERRO_NAO_RECUPERAVEL) ?? false;
}
