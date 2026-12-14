import { describe, expect, it } from "vitest";
import { metadadosDeAceite, validarAceite } from "./aceite";
import { VERSAO_LEGAL } from "./versao";

const SEM_ACEITE = "Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.";
const SEM_AUTORIZACAO =
  "Confirme que você é o responsável legal ou que tem a autorização dele para cadastrar um menor de 18 anos.";

describe("validarAceite", () => {
  it("aluno e responsável só precisam aceitar os documentos", () => {
    expect(validarAceite({ role: "aluno", aceite: true, autorizacao: false })).toBeNull();
    expect(validarAceite({ role: "responsavel", aceite: true, autorizacao: false })).toBeNull();
  });

  it("sem aceite não cria a conta, em qualquer perfil", () => {
    for (const role of ["aluno", "aluno_menor", "responsavel"]) {
      expect(validarAceite({ role, aceite: false, autorizacao: true })).toBe(SEM_ACEITE);
    }
  });

  it("aluno menor também precisa da declaração de responsável legal", () => {
    expect(validarAceite({ role: "aluno_menor", aceite: true, autorizacao: false })).toBe(SEM_AUTORIZACAO);
    expect(validarAceite({ role: "aluno_menor", aceite: true, autorizacao: true })).toBeNull();
  });

  it("falta de aceite vem antes da falta de autorização", () => {
    expect(validarAceite({ role: "aluno_menor", aceite: false, autorizacao: false })).toBe(SEM_ACEITE);
  });
});

describe("metadadosDeAceite", () => {
  const agora = new Date("2026-12-14T15:30:00Z");

  it("grava a data em ISO e a versão em vigor", () => {
    expect(metadadosDeAceite(agora, "aluno")).toEqual({
      termos_aceitos_em: "2026-12-14T15:30:00.000Z",
      termos_versao: VERSAO_LEGAL,
    });
  });

  it("aceita outra versão", () => {
    expect(metadadosDeAceite(agora, "aluno", "2027-01-01").termos_versao).toBe("2027-01-01");
  });

  it("só registra a autorização do responsável para aluno menor", () => {
    expect(metadadosDeAceite(agora, "aluno_menor")).toMatchObject({ autorizacao_responsavel: true });
    expect(metadadosDeAceite(agora, "responsavel")).not.toHaveProperty("autorizacao_responsavel");
    expect(metadadosDeAceite(agora, "aluno")).not.toHaveProperty("autorizacao_responsavel");
  });
});
