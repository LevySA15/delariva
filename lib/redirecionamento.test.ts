import { describe, expect, it } from "vitest";
import { caminhoInternoSeguro, urlDeLogin } from "./redirecionamento";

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
