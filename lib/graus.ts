// Graus de cada faixa e a aparência da faixa preta nos graus altos (padrão IBJJF).
//
// - Faixas coloridas (adulto e infantil): graus 0 a 4.
// - Faixa preta: graus 0 a 10. O grau 0 é a "preta lisa"; do 1º ao 6º grau a faixa segue preta;
//   o 7º grau é a coral vermelha e preta; o 8º, a coral vermelha e branca; o 9º e o 10º, a vermelha.
//   A IBJJF só descreve até o 9º grau; o 10º aparece em outras fontes como reservado aos pioneiros,
//   mas o sistema aceita o 10 porque o dono da academia pediu o teto teórico.
//
// O banco repete a mesma regra (migration 0032, constraint `graduacoes_grau_check`).
import { FAIXA_COR_HEX, faixasPorCategoria, type FaixaCategoria } from "./domain";

export const GRAU_MAXIMO_COMUM = 4;
export const GRAU_MAXIMO_FAIXA_PRETA = 10;

const COR_VERMELHA = "#dc2626";
const COR_FAIXA_DESCONHECIDA = "#9ca3af";

export function grausDaFaixa(categoria: FaixaCategoria, faixa: string): number[] {
  if (!faixasPorCategoria(categoria).includes(faixa)) return [];
  const maximo = categoria === "adulto" && faixa === "preta" ? GRAU_MAXIMO_FAIXA_PRETA : GRAU_MAXIMO_COMUM;
  return Array.from({ length: maximo + 1 }, (_, grau) => grau);
}

export function grauValido(categoria: FaixaCategoria, faixa: string, grau: number): boolean {
  return Number.isInteger(grau) && grausDaFaixa(categoria, faixa).includes(grau);
}

export type AparenciaDaFaixa = {
  /** Valor CSS de `background` (pode ser um degradê de duas cores, como a coral). */
  fundo: string;
  /** Uma cor lisa só, para bordas e detalhes. */
  cor: string;
  /** "coral" ou "vermelha" nos graus altos da preta; senão nulo. */
  etiqueta: "coral" | "vermelha" | null;
  /** Texto para dica/leitor de tela: "azul", "coral (vermelha e preta)"... */
  descricao: string;
};

function meioAMeio(esquerda: string, direita: string): string {
  return `linear-gradient(90deg, ${esquerda} 50%, ${direita} 50%)`;
}

export function aparenciaDaFaixa(faixa: string, grau = 0): AparenciaDaFaixa {
  if (faixa === "preta") {
    const preta = FAIXA_COR_HEX.preta;
    if (grau === 7) {
      return {
        fundo: meioAMeio(COR_VERMELHA, preta),
        cor: COR_VERMELHA,
        etiqueta: "coral",
        descricao: "coral (vermelha e preta)",
      };
    }
    if (grau === 8) {
      return {
        fundo: meioAMeio(COR_VERMELHA, FAIXA_COR_HEX.branca),
        cor: COR_VERMELHA,
        etiqueta: "coral",
        descricao: "coral (vermelha e branca)",
      };
    }
    if (grau >= 9) {
      return { fundo: COR_VERMELHA, cor: COR_VERMELHA, etiqueta: "vermelha", descricao: "vermelha" };
    }
  }
  const cor = FAIXA_COR_HEX[faixa] ?? COR_FAIXA_DESCONHECIDA;
  return { fundo: cor, cor, etiqueta: null, descricao: faixa };
}
