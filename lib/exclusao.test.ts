import { describe, expect, it } from "vitest";
import {
  caminhosDasFotos,
  confirmacaoValida,
  interpretarMotivo,
  MENSAGEM_ERRO_PREFIXO,
  mensagemDeBloqueio,
  motivoDoErro,
  PALAVRA_DE_CONFIRMACAO,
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
