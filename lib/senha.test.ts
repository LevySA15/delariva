import { describe, expect, it } from "vitest";
import { interpretarLink, mensagemDeErroDeSenha, normalizarEmail, origemDoSite, SENHA_MINIMA, validarNovaSenha } from "./senha";

describe("validarNovaSenha", () => {
  it("aceita senha com o mínimo de caracteres e confirmação igual", () => {
    expect(validarNovaSenha("abc123", "abc123")).toBeNull();
    expect(validarNovaSenha("uma senha bem longa", "uma senha bem longa")).toBeNull();
  });

  it("recusa senha curta", () => {
    expect(SENHA_MINIMA).toBe(6);
    expect(validarNovaSenha("abc12", "abc12")).toBe("A senha precisa ter pelo menos 6 caracteres.");
    expect(validarNovaSenha("", "")).toBe("A senha precisa ter pelo menos 6 caracteres.");
  });

  it("recusa senha feita só de espaços, mesmo com 6 ou mais", () => {
    expect(validarNovaSenha("      ", "      ")).toBe("A senha precisa ter pelo menos 6 caracteres.");
    expect(validarNovaSenha("        ", "        ")).toBe("A senha precisa ter pelo menos 6 caracteres.");
  });

  it("recusa confirmação diferente", () => {
    expect(validarNovaSenha("abc123", "abc124")).toBe("As senhas não são iguais.");
    expect(validarNovaSenha("abc123", "")).toBe("As senhas não são iguais.");
  });

  it("não apara espaços das pontas: senha com espaço no fim é outra senha", () => {
    expect(validarNovaSenha("abc123 ", "abc123")).toBe("As senhas não são iguais.");
    expect(validarNovaSenha("abc123 ", "abc123 ")).toBeNull();
  });
});

describe("normalizarEmail", () => {
  it("apara espaços e põe em minúsculas", () => {
    expect(normalizarEmail("  Levy.Anjos@Gmail.COM \n")).toBe("levy.anjos@gmail.com");
  });

  it("valor que não é texto vira vazio", () => {
    expect(normalizarEmail(null)).toBe("");
    expect(normalizarEmail(undefined)).toBe("");
    expect(normalizarEmail(42)).toBe("");
    expect(normalizarEmail(new File([], "x"))).toBe("");
  });
});

describe("origemDoSite", () => {
  it("prefere o origin da requisição", () => {
    expect(origemDoSite("https://delarivasaj.vercel.app", "outro.com", "http")).toBe("https://delarivasaj.vercel.app");
  });

  it("tira a barra final e o caminho do origin", () => {
    expect(origemDoSite("https://delarivasaj.vercel.app/", null, null)).toBe("https://delarivasaj.vercel.app");
  });

  it("sem origin, monta com protocolo e host", () => {
    expect(origemDoSite(null, "delarivasaj.vercel.app", "https")).toBe("https://delarivasaj.vercel.app");
    expect(origemDoSite(null, "localhost:3000", "http")).toBe("http://localhost:3000");
  });

  it("sem protocolo informado, assume https", () => {
    expect(origemDoSite(null, "delarivasaj.vercel.app", null)).toBe("https://delarivasaj.vercel.app");
  });

  it("usa só o primeiro valor quando o proxy manda uma lista", () => {
    expect(origemDoSite(null, "delarivasaj.vercel.app, interno", "https, http")).toBe("https://delarivasaj.vercel.app");
  });

  it("recusa o que não é endereço web", () => {
    expect(origemDoSite("javascript:alert(1)", null, null)).toBeNull();
    expect(origemDoSite("null", null, null)).toBeNull();
    expect(origemDoSite(null, null, null)).toBeNull();
    expect(origemDoSite(null, "evil.com/x", "https")).toBeNull();
    expect(origemDoSite(null, "a b.com", "https")).toBeNull();
    expect(origemDoSite(null, "site.com", "ftp")).toBeNull();
  });
});

describe("mensagemDeErroDeSenha", () => {
  it("link vencido ou já usado", () => {
    const vencido = "Este link venceu ou já foi usado. Peça um novo.";
    for (const codigo of ["otp_expired", "flow_state_expired", "flow_state_not_found", "bad_code_verifier"]) {
      expect(mensagemDeErroDeSenha(codigo)).toBe(vencido);
    }
  });

  it("senha igual à atual e senha fraca", () => {
    expect(mensagemDeErroDeSenha("same_password")).toBe("A nova senha precisa ser diferente da atual.");
    expect(mensagemDeErroDeSenha("weak_password")).toBe("Essa senha é fraca demais. Escolha outra.");
  });

  it("limite de envios", () => {
    const limite = "Muitas tentativas. Aguarde um minuto e tente de novo.";
    expect(mensagemDeErroDeSenha("over_email_send_rate_limit")).toBe(limite);
    expect(mensagemDeErroDeSenha("over_request_rate_limit")).toBe(limite);
  });

  it("sessão perdida", () => {
    expect(mensagemDeErroDeSenha("session_not_found")).toBe("Sua sessão expirou. Peça um novo link.");
    expect(mensagemDeErroDeSenha("session_expired")).toBe("Sua sessão expirou. Peça um novo link.");
  });

  it("código desconhecido ou ausente cai na mensagem genérica, sem texto cru do Supabase", () => {
    const generica = "Não foi possível agora. Tente novamente em instantes.";
    expect(mensagemDeErroDeSenha("unexpected_failure")).toBe(generica);
    expect(mensagemDeErroDeSenha(undefined)).toBe(generica);
  });
});

describe("interpretarLink", () => {
  it("link do e-mail com token_hash e type=recovery", () => {
    expect(interpretarLink("abc123", "recovery", undefined)).toEqual({ tipo: "token_hash", valor: "abc123" });
  });

  it("reserva: link com code (fluxo padrão do Supabase)", () => {
    expect(interpretarLink(undefined, undefined, "codigo-1")).toEqual({ tipo: "codigo", valor: "codigo-1" });
    expect(interpretarLink(null, null, "codigo-1")).toEqual({ tipo: "codigo", valor: "codigo-1" });
  });

  it("sem token_hash nem code é link inválido", () => {
    expect(interpretarLink(undefined, undefined, undefined)).toBeNull();
    expect(interpretarLink("", "recovery", "")).toBeNull();
    expect(interpretarLink("   ", "recovery", undefined)).toBeNull();
  });

  it("type diferente de recovery é recusado, mesmo com code junto (não escolhe outro caminho)", () => {
    expect(interpretarLink("abc123", "signup", undefined)).toBeNull();
    expect(interpretarLink("abc123", "email_change", "codigo-1")).toBeNull();
    expect(interpretarLink("abc123", undefined, undefined)).toBeNull();
    expect(interpretarLink("abc123", "recovery ", undefined)).toBeNull();
  });

  it("valores que não são texto ou são enormes são recusados", () => {
    expect(interpretarLink(["a", "b"], "recovery", undefined)).toBeNull();
    expect(interpretarLink(undefined, undefined, 42)).toBeNull();
    expect(interpretarLink("x".repeat(600), "recovery", undefined)).toBeNull();
    expect(interpretarLink(undefined, undefined, "x".repeat(600))).toBeNull();
  });
});
