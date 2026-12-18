import { describe, expect, it } from "vitest";
import {
  caminhosDasFotos,
  confirmacaoValida,
  ERRO_NAO_RECUPERAVEL,
  interpretarMotivo,
  limiteParaRecuperar,
  MENSAGEM_ERRO_PREFIXO,
  mensagemDeBloqueio,
  motivoDoErro,
  PALAVRA_DE_CONFIRMACAO,
  PRAZO_PARA_RECUPERAR_EM_DIAS,
  prazoDeRecuperacaoAcabou,
  rotuloDeDias,
  situacaoDaRecuperacao,
  type MotivoDeBloqueio,
} from "./exclusao";

describe("confirmacaoValida", () => {
  it("aceita a palavra em qualquer caixa e com espaços nas pontas (teclado do celular)", () => {
    expect(PALAVRA_DE_CONFIRMACAO).toBe("EXCLUIR");
    for (const texto of ["EXCLUIR", "excluir", "  Excluir  ", "excluir\n"]) {
      expect(confirmacaoValida(texto)).toBe(true);
    }
  });

  it("recusa qualquer outra coisa, inclusive o que não é texto", () => {
    for (const valor of ["", "   ", "EXCLUI", "EXCLUIR TUDO", "exclu ir", null, undefined, 42, {}]) {
      expect(confirmacaoValida(valor)).toBe(false);
    }
  });
});

describe("interpretarMotivo", () => {
  it("sem código quer dizer que a exclusão está liberada", () => {
    for (const valor of [null, undefined, ""]) {
      expect(interpretarMotivo(valor)).toBeNull();
    }
  });

  it("devolve os códigos que o banco conhece", () => {
    for (const codigo of ["equipe", "dependentes", "mensalidade_aberta"] as const) {
      expect(interpretarMotivo(codigo)).toBe(codigo);
    }
  });

  it("código desconhecido BLOQUEIA (nunca libera por engano)", () => {
    expect(interpretarMotivo("qualquer-coisa")).toBe("desconhecido");
    expect(interpretarMotivo(42)).toBe("desconhecido");
    expect(interpretarMotivo({})).toBe("desconhecido");
  });
});

describe("mensagemDeBloqueio", () => {
  const motivos: MotivoDeBloqueio[] = ["equipe", "dependentes", "mensalidade_aberta", "desconhecido"];

  it("tem texto próprio, em português com acento, para cada motivo", () => {
    const textos = motivos.map(mensagemDeBloqueio);
    expect(new Set(textos).size).toBe(motivos.length);
    for (const texto of textos) {
      expect(texto.trim()).not.toBe("");
      expect(texto).not.toMatch(/\b(nao|voce|exclusao)\b/i);
    }
  });

  it("manda a pessoa para a academia e explica a mensalidade em aberto", () => {
    expect(mensagemDeBloqueio("equipe")).toBe(
      "Contas de professor e de dono são encerradas pela academia. Fale com a academia para pedir a exclusão.",
    );
    expect(mensagemDeBloqueio("mensalidade_aberta")).toMatch(/mensalidade/);
    expect(mensagemDeBloqueio("mensalidade_aberta")).toMatch(/academia/);
    expect(mensagemDeBloqueio("dependentes")).toBe(
      "Sua conta está ligada a um aluno menor. Peça à academia para desvincular o dependente antes de excluir a conta.",
    );
    expect(mensagemDeBloqueio("desconhecido")).toBe("Não foi possível liberar a exclusão agora. Fale com a academia.");
  });
});

describe("caminhosDasFotos", () => {
  it("só devolve arquivos da pasta da própria pessoa", () => {
    expect(caminhosDasFotos("u1", ["avatar.png", "cover.jpg", "../x", "a/b", "", ".", ".."])).toEqual([
      "u1/avatar.png",
      "u1/cover.jpg",
    ]);
  });

  it("sem arquivos, nada a remover", () => {
    expect(caminhosDasFotos("u1", [])).toEqual([]);
  });
});

describe("motivoDoErro", () => {
  it("lê o código que a função do banco manda depois do prefixo", () => {
    expect(MENSAGEM_ERRO_PREFIXO).toBe("conta_nao_pode_ser_excluida:");
    expect(motivoDoErro("conta_nao_pode_ser_excluida:mensalidade_aberta")).toBe("mensalidade_aberta");
    expect(motivoDoErro("conta_nao_pode_ser_excluida:equipe")).toBe("equipe");
  });

  it("prefixo com código estranho vira 'desconhecido'; outro erro não é de bloqueio", () => {
    expect(motivoDoErro("conta_nao_pode_ser_excluida:xyz")).toBe("desconhecido");
    expect(motivoDoErro("conta_nao_pode_ser_excluida:")).toBe("desconhecido");
    expect(motivoDoErro("permission denied")).toBeNull();
    expect(motivoDoErro(undefined)).toBeNull();
  });
});

describe("prazo para recuperar a conta apagada", () => {
  const APAGOU = "2026-12-17T15:00:00Z";

  it("são 30 dias a partir do instante em que a pessoa apagou", () => {
    expect(PRAZO_PARA_RECUPERAR_EM_DIAS).toBe(30);
    expect(limiteParaRecuperar(APAGOU).toISOString()).toBe("2027-01-16T15:00:00.000Z");
  });

  it("no mesmo dia faltam 30 dias e dá para recuperar", () => {
    const s = situacaoDaRecuperacao(APAGOU, new Date("2026-12-17T15:05:00Z"));
    expect(s).toMatchObject({ podeRecuperar: true, diasRestantes: 30 });
  });

  it("conta os dias que faltam arredondando para cima (23 horas ainda é 1 dia)", () => {
    expect(situacaoDaRecuperacao(APAGOU, new Date("2027-01-15T16:00:00Z"))).toMatchObject({ podeRecuperar: true, diasRestantes: 1 });
    expect(situacaoDaRecuperacao(APAGOU, new Date("2027-01-01T15:00:00Z"))).toMatchObject({ podeRecuperar: true, diasRestantes: 15 });
  });

  it("no instante exato do limite e depois dele acabou (igual ao banco: só recupera antes do limite)", () => {
    expect(situacaoDaRecuperacao(APAGOU, new Date("2027-01-16T15:00:00Z"))).toMatchObject({ podeRecuperar: false, diasRestantes: 0 });
    expect(situacaoDaRecuperacao(APAGOU, new Date("2027-02-20T00:00:00Z"))).toMatchObject({ podeRecuperar: false, diasRestantes: 0 });
  });

  it("rotuloDeDias fala no singular e no plural", () => {
    expect(rotuloDeDias(1)).toBe("1 dia");
    expect(rotuloDeDias(30)).toBe("30 dias");
    expect(rotuloDeDias(0)).toBe("0 dias");
  });

  it("reconhece o erro de 'não dá mais para recuperar' que a função do banco levanta", () => {
    expect(ERRO_NAO_RECUPERAVEL).toBe("conta_nao_recuperavel");
    expect(prazoDeRecuperacaoAcabou("conta_nao_recuperavel")).toBe(true);
    expect(prazoDeRecuperacaoAcabou("permission denied")).toBe(false);
    expect(prazoDeRecuperacaoAcabou(undefined)).toBe(false);
  });
});
