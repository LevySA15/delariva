import { describe, expect, it } from "vitest";
import {
  caminhoInternoSeguro,
  comDestino,
  destinoDeRetorno,
  enderecoDeConfirmacao,
  tipoDeRota,
  urlDeLogin,
} from "./redirecionamento";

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

  it("a página de exclusão de conta também abre sem login (é o link que a Play Store pede)", () => {
    for (const caminho of ["/excluir-conta", "/excluir-conta/", "/excluir-conta?origem=loja"]) {
      expect(tipoDeRota(caminho)).toBe("aberta");
    }
  });

  it("a página de baixar o app abre sem login (o aluno baixa o app antes de ter conta)", () => {
    for (const caminho of ["/baixar-app", "/baixar-app/", "/baixar-app?origem=whatsapp"]) {
      expect(tipoDeRota(caminho)).toBe("aberta");
    }
  });

  it("criar a nova senha exige sessão (a do link do e-mail)", () => {
    expect(tipoDeRota("/redefinir-senha")).toBe("privada");
  });

  it("o resto é privado, inclusive nomes que só começam parecido", () => {
    for (const caminho of ["/", "/aulas", "/checkin/abc", "/loginx", "/login-ajuda", "/cadastro-teste", "/authors", "/esqueci-senhas", "/termos-extra", "/privacidade2", "/excluir-conta-x", "/excluirconta", "/baixar-app-x", "/baixarapp"]) {
      expect(tipoDeRota(caminho)).toBe("privada");
    }
  });
});

describe("destinoDeRetorno", () => {
  it("devolve o caminho interno seguro", () => {
    expect(destinoDeRetorno("/checkin/abc")).toBe("/checkin/abc");
    expect(destinoDeRetorno("/aulas/x?dias=14")).toBe("/aulas/x?dias=14");
  });

  it("vazio quando não há para onde voltar: ausente, não texto, início, telas de entrada e outro site", () => {
    for (const valor of [undefined, null, "", "/", 42, ["/checkin/a", "/checkin/b"], "/login", "/cadastro?next=/x", "//evil.com", "https://evil.com", "/\\evil.com", "/\t/evil.com"]) {
      expect(destinoDeRetorno(valor)).toBe("");
    }
  });
});

describe("comDestino", () => {
  it("anexa o destino a um caminho sem query", () => {
    expect(comDestino("/cadastro", "/checkin/abc")).toBe("/cadastro?next=%2Fcheckin%2Fabc");
    expect(comDestino("/login", "/checkin/abc")).toBe("/login?next=%2Fcheckin%2Fabc");
  });

  it("anexa com & quando o caminho já tem query", () => {
    expect(comDestino("/confirme-email?email=a%40b.com", "/checkin/abc")).toBe(
      "/confirme-email?email=a%40b.com&next=%2Fcheckin%2Fabc",
    );
  });

  it("preserva a query do próprio destino, codificada", () => {
    expect(comDestino("/cadastro", "/aulas/x?dias=14")).toBe("/cadastro?next=%2Faulas%2Fx%3Fdias%3D14");
  });

  it("sem destino útil, devolve o caminho como está", () => {
    for (const valor of [undefined, null, "", "/", "/login", "//evil.com", "https://evil.com", ["/a", "/b"]]) {
      expect(comDestino("/cadastro", valor)).toBe("/cadastro");
      expect(comDestino("/confirme-email?email=a%40b.com", valor)).toBe("/confirme-email?email=a%40b.com");
    }
  });
});

describe("enderecoDeConfirmacao", () => {
  it("o link do e-mail cai no login já com o destino (ex.: o check-in do QR)", () => {
    expect(enderecoDeConfirmacao("https://delarivasaj.vercel.app", "/checkin/abc")).toBe(
      "https://delarivasaj.vercel.app/login?next=%2Fcheckin%2Fabc",
    );
  });

  it("sem destino útil ou sem site conhecido não muda o link padrão do Supabase", () => {
    expect(enderecoDeConfirmacao("https://delarivasaj.vercel.app", "")).toBeUndefined();
    expect(enderecoDeConfirmacao("https://delarivasaj.vercel.app", "/")).toBeUndefined();
    expect(enderecoDeConfirmacao("https://delarivasaj.vercel.app", "//evil.com")).toBeUndefined();
    expect(enderecoDeConfirmacao("https://delarivasaj.vercel.app", null)).toBeUndefined();
    expect(enderecoDeConfirmacao(null, "/checkin/abc")).toBeUndefined();
  });
});
