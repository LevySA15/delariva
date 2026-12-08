import { describe, expect, it } from "vitest";
import { PERFIS_DE_CADASTRO, perfilDeCadastro } from "./cadastro";

describe("PERFIS_DE_CADASTRO", () => {
  it("oferece só os perfis de público, nunca dono nem professor", () => {
    expect([...PERFIS_DE_CADASTRO]).toEqual(["aluno", "aluno_menor", "responsavel"]);
  });
});

describe("perfilDeCadastro", () => {
  it("aceita os perfis de público", () => {
    expect(perfilDeCadastro("aluno")).toBe("aluno");
    expect(perfilDeCadastro("aluno_menor")).toBe("aluno_menor");
    expect(perfilDeCadastro("responsavel")).toBe("responsavel");
  });

  it("não deixa ninguém se cadastrar como dono ou professor", () => {
    expect(perfilDeCadastro("dono")).toBe("aluno");
    expect(perfilDeCadastro("professor")).toBe("aluno");
  });

  it("cai em aluno para qualquer valor desconhecido ou ausente", () => {
    expect(perfilDeCadastro("")).toBe("aluno");
    expect(perfilDeCadastro("DONO")).toBe("aluno");
    expect(perfilDeCadastro(" dono")).toBe("aluno");
    expect(perfilDeCadastro("admin")).toBe("aluno");
    expect(perfilDeCadastro(null)).toBe("aluno");
    expect(perfilDeCadastro(undefined)).toBe("aluno");
    expect(perfilDeCadastro(42)).toBe("aluno");
  });
});
