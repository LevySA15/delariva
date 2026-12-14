import { describe, expect, it } from "vitest";
import { caminhoInternoSeguro, tipoDeRota, urlDeLogin } from "./redirecionamento";

describe("caminhoInternoSeguro", () => {
  it("aceita caminhos internos, com query e hash", () => {
    expect(caminhoInternoSeguro("/checkin/abc-123")).toBe("/checkin/abc-123");
    expect(caminhoInternoSeguro("/aulas/x?dias=14#lista")).toBe("/aulas/x?dias=14#lista");
  });

  it("recusa endereços de outro site (redirecionamento aberto)", () => {
    expect(caminhoInternoSeguro("https://evil.com")).toBe("/");
    expect(caminhoInternoSeguro("//evil.com")).toBe("/");
    expect(caminhoInternoSeguro("///evil.com")).toBe("/");
    expect(caminhoInternoSeguro("/\\evil.com")).toBe("/");
    expect(caminhoInternoSeguro("\\\\evil.com")).toBe("/");
    expect(caminhoInternoSeguro("javascript:alert(1)")).toBe("/");
    expect(caminhoInternoSeguro("evil.com/checkin")).toBe("/");
  });

  it("recusa caracteres de controle que o navegador ignora e que reabrem '//'", () => {
    expect(caminhoInternoSeguro("/\t/evil.com")).toBe("/");
    expect(caminhoInternoSeguro("/\n/evil.com")).toBe("/");
    expect(caminhoInternoSeguro("/\r/evil.com")).toBe("/");
    expect(caminhoInternoSeguro("/ok\u0000")).toBe("/");
  });

  it("vazio, ausente ou não texto cai no padrão", () => {
    expect(caminhoInternoSeguro("")).toBe("/");
    expect(caminhoInternoSeguro(null)).toBe("/");
    expect(caminhoInternoSeguro(undefined)).toBe("/");
  });

  it("não volta para as telas de login/cadastro (evita laço)", () => {
    expect(caminhoInternoSeguro("/login")).toBe("/");
    expect(caminhoInternoSeguro("/login?next=/x")).toBe("/");
    expect(caminhoInternoSeguro("/cadastro")).toBe("/");
    expect(caminhoInternoSeguro("/confirme-email?email=a%40b.com")).toBe("/");
    expect(caminhoInternoSeguro("/esqueci-senha")).toBe("/");
  });

  it("não confunde caminhos que só começam parecido", () => {
    expect(caminhoInternoSeguro("/login-ajuda")).toBe("/login-ajuda");
  });

  it("usa o padrão informado e recusa endereços enormes", () => {
    expect(caminhoInternoSeguro("//x", "/inicio")).toBe("/inicio");
    expect(caminhoInternoSeguro("/" + "a".repeat(3000))).toBe("/");
  });
});

describe("urlDeLogin", () => {
  it("guarda para onde a pessoa queria ir", () => {
    expect(urlDeLogin("/checkin/abc", "")).toBe("/login?next=%2Fcheckin%2Fabc");
    expect(urlDeLogin("/aulas/x", "?dias=14")).toBe("/login?next=%2Faulas%2Fx%3Fdias%3D14");
  });

  it("início, login e endereços suspeitos vão para /login simples", () => {
    expect(urlDeLogin("/", "")).toBe("/login");
    expect(urlDeLogin("/login", "")).toBe("/login");
    expect(urlDeLogin("//evil.com", "")).toBe("/login");
  });
});

describe("tipoDeRota", () => {
  it("telas de entrada são públicas", () => {
    for (const caminho of ["/login", "/cadastro", "/confirme-email", "/esqueci-senha", "/login/", "/confirme-email/x"]) {
      expect(tipoDeRota(caminho)).toBe("publica");
    }
  });

  it("o link do e-mail (/auth/...) não é redirecionado nem logado nem deslogado", () => {
    expect(tipoDeRota("/auth/confirmar")).toBe("link-de-autenticacao");
    expect(tipoDeRota("/auth")).toBe("link-de-autenticacao");
  });

  it("Termos e Privacidade abrem para qualquer pessoa, logada ou não, sem redirecionar", () => {
    for (const caminho of ["/termos", "/privacidade", "/termos/", "/privacidade/"]) {
      expect(tipoDeRota(caminho)).toBe("aberta");
    }
  });

  it("criar a nova senha exige sessão (a do link do e-mail)", () => {
    expect(tipoDeRota("/redefinir-senha")).toBe("privada");
  });

  it("o resto é privado, inclusive nomes que só começam parecido", () => {
    for (const caminho of ["/", "/aulas", "/checkin/abc", "/loginx", "/login-ajuda", "/cadastro-teste", "/authors", "/esqueci-senhas", "/termos-extra", "/privacidade2"]) {
      expect(tipoDeRota(caminho)).toBe("privada");
    }
  });
});
