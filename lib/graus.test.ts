import { describe, expect, it } from "vitest";
import { aparenciaDaFaixa, grauValido, grausDaFaixa } from "./graus";

describe("grausDaFaixa", () => {
  it("faixas coloridas do adulto vão de 0 a 4", () => {
    for (const faixa of ["branca", "azul", "roxa", "marrom"]) {
      expect(grausDaFaixa("adulto", faixa)).toEqual([0, 1, 2, 3, 4]);
    }
  });

  it("faixa preta vai de 0 a 10 (1º–6º preta, 7º–8º coral, 9º–10º vermelha)", () => {
    expect(grausDaFaixa("adulto", "preta")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("faixas infantis vão de 0 a 4", () => {
    expect(grausDaFaixa("infantil", "verde")).toEqual([0, 1, 2, 3, 4]);
  });

  it("faixa que não existe na categoria não tem graus", () => {
    expect(grausDaFaixa("infantil", "preta")).toEqual([]);
    expect(grausDaFaixa("adulto", "verde")).toEqual([]);
    expect(grausDaFaixa("adulto", "")).toEqual([]);
  });
});

describe("grauValido", () => {
  it("aceita os graus de cada faixa", () => {
    expect(grauValido("adulto", "preta", 0)).toBe(true);
    expect(grauValido("adulto", "preta", 3)).toBe(true);
    expect(grauValido("adulto", "preta", 7)).toBe(true);
    expect(grauValido("adulto", "preta", 10)).toBe(true);
    expect(grauValido("adulto", "azul", 4)).toBe(true);
    expect(grauValido("infantil", "cinza", 2)).toBe(true);
  });

  it("recusa grau acima do limite da faixa", () => {
    expect(grauValido("adulto", "preta", 11)).toBe(false);
    expect(grauValido("adulto", "marrom", 5)).toBe(false);
    expect(grauValido("infantil", "verde", 5)).toBe(false);
  });

  it("recusa número quebrado, negativo, NaN e faixa fora da categoria", () => {
    expect(grauValido("adulto", "preta", 1.5)).toBe(false);
    expect(grauValido("adulto", "preta", -1)).toBe(false);
    expect(grauValido("adulto", "preta", Number.NaN)).toBe(false);
    expect(grauValido("infantil", "preta", 0)).toBe(false);
    expect(grauValido("adulto", "dourada", 0)).toBe(false);
  });
});

describe("aparenciaDaFaixa", () => {
  it("faixas comuns usam a cor da faixa e nenhuma etiqueta", () => {
    const a = aparenciaDaFaixa("azul", 2);
    expect(a.fundo).toBe("#1d4ed8");
    expect(a.cor).toBe("#1d4ed8");
    expect(a.etiqueta).toBeNull();
    expect(a.descricao).toBe("azul");
  });

  it("faixa preta lisa e até o 6º grau seguem pretas", () => {
    for (const grau of [0, 1, 3, 6]) {
      const a = aparenciaDaFaixa("preta", grau);
      expect(a.fundo).toBe("#111111");
      expect(a.etiqueta).toBeNull();
    }
  });

  it("7º grau é coral vermelha e preta; 8º, coral vermelha e branca", () => {
    const sete = aparenciaDaFaixa("preta", 7);
    expect(sete.etiqueta).toBe("coral");
    expect(sete.descricao).toBe("coral (vermelha e preta)");
    expect(sete.fundo).toContain("gradient");
    expect(sete.fundo).toContain("#111111");

    const oito = aparenciaDaFaixa("preta", 8);
    expect(oito.etiqueta).toBe("coral");
    expect(oito.descricao).toBe("coral (vermelha e branca)");
    expect(oito.fundo).toContain("gradient");
    expect(oito.fundo).toContain("#f5f5f5");
  });

  it("9º e 10º graus são vermelha lisa", () => {
    for (const grau of [9, 10]) {
      const a = aparenciaDaFaixa("preta", grau);
      expect(a.etiqueta).toBe("vermelha");
      expect(a.descricao).toBe("vermelha");
      expect(a.fundo).toBe("#dc2626");
    }
  });

  it("a cor lisa (para bordas) é vermelha nos graus de coral e vermelha", () => {
    expect(aparenciaDaFaixa("preta", 7).cor).toBe("#dc2626");
    expect(aparenciaDaFaixa("preta", 8).cor).toBe("#dc2626");
    expect(aparenciaDaFaixa("preta", 10).cor).toBe("#dc2626");
  });

  it("sem grau informado, mostra a faixa pura; faixa desconhecida cai no cinza", () => {
    expect(aparenciaDaFaixa("preta").fundo).toBe("#111111");
    expect(aparenciaDaFaixa("dourada", 0).cor).toBe("#9ca3af");
  });

  it("a etiqueta de coral/vermelha só vale para a faixa preta", () => {
    expect(aparenciaDaFaixa("azul", 7).etiqueta).toBeNull();
  });
});
