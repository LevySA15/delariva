import { describe, expect, it } from "vitest";
import { montarPrimeirosPassos, type ContagensDaAcademia } from "./primeiros-passos";

const VAZIA: ContagensDaAcademia = {
  pixConfigurado: false,
  planosAtivos: 0,
  turmasAtivas: 0,
  professores: 0,
  matriculasAtivas: 0,
  mensalidades: 0,
  primeiraTurmaId: null,
};

const ids = (r: ReturnType<typeof montarPrimeirosPassos>) => r.passos.map((p) => p.id);
const passo = (r: ReturnType<typeof montarPrimeirosPassos>, id: string) => {
  const p = r.passos.find((x) => x.id === id);
  if (!p) throw new Error(`passo ${id} não existe`);
  return p;
};

describe("montarPrimeirosPassos", () => {
  it("academia vazia: nenhum passo feito, o primeiro é a chave Pix", () => {
    const r = montarPrimeirosPassos(VAZIA);
    expect(r.feitos).toBe(0);
    expect(r.total).toBe(5);
    expect(r.completo).toBe(false);
    expect(r.proximoId).toBe("pix");
    expect(r.passos.every((p) => !p.feito)).toBe(true);
  });

  it("mantém a ordem pensada para quem começa do zero", () => {
    expect(ids(montarPrimeirosPassos(VAZIA))).toEqual(["pix", "planos", "turmas", "professores", "alunos", "mensalidades"]);
  });

  it("só os 5 passos obrigatórios contam no progresso; professores é opcional", () => {
    const r = montarPrimeirosPassos(VAZIA);
    expect(passo(r, "professores").opcional).toBe(true);
    expect(r.passos.filter((p) => !p.opcional)).toHaveLength(5);
  });

  it("cada passo fica feito quando a contagem correspondente é maior que zero", () => {
    const r = montarPrimeirosPassos({
      pixConfigurado: true,
      planosAtivos: 2,
      turmasAtivas: 1,
      professores: 1,
      matriculasAtivas: 3,
      mensalidades: 3,
      primeiraTurmaId: "t1",
    });
    expect(r.passos.every((p) => p.feito)).toBe(true);
    expect(r.feitos).toBe(5);
    expect(r.completo).toBe(true);
    expect(r.proximoId).toBeNull();
  });

  it("sem professor cadastrado o cartão pode terminar (o passo é opcional)", () => {
    const r = montarPrimeirosPassos({
      pixConfigurado: true,
      planosAtivos: 2,
      turmasAtivas: 1,
      professores: 0,
      matriculasAtivas: 3,
      mensalidades: 3,
      primeiraTurmaId: "t1",
    });
    expect(passo(r, "professores").feito).toBe(false);
    expect(r.completo).toBe(true);
  });

  it("os planos já criados (e só eles) adiantam o progresso e o próximo passo", () => {
    const r = montarPrimeirosPassos({ ...VAZIA, planosAtivos: 2 });
    expect(passo(r, "planos").feito).toBe(true);
    expect(r.feitos).toBe(1);
    expect(r.proximoId).toBe("pix");
  });

  it("o próximo passo é o primeiro OBRIGATÓRIO que falta, pulando o opcional", () => {
    const r = montarPrimeirosPassos({ ...VAZIA, pixConfigurado: true, planosAtivos: 1, turmasAtivas: 1 });
    expect(r.proximoId).toBe("alunos");
  });

  it("cada passo aponta para a tela certa", () => {
    const r = montarPrimeirosPassos(VAZIA);
    expect(passo(r, "pix").href).toBe("/configuracoes/financeiro");
    expect(passo(r, "planos").href).toBe("/financeiro/planos");
    expect(passo(r, "turmas").href).toBe("/aulas/nova");
    expect(passo(r, "professores").href).toBe("/configuracoes/usuarios");
    expect(passo(r, "mensalidades").href).toBe("/financeiro/nova");
  });

  it("o passo dos alunos leva ao QR da primeira turma; sem turma, à lista de aulas", () => {
    expect(passo(montarPrimeirosPassos(VAZIA), "alunos").href).toBe("/aulas");
    expect(passo(montarPrimeirosPassos({ ...VAZIA, turmasAtivas: 1, primeiraTurmaId: "abc-123" }), "alunos").href).toBe(
      "/aulas/abc-123/qrcode",
    );
  });

  it("todo passo tem título e descrição em português, sem ficar vazio", () => {
    for (const p of montarPrimeirosPassos(VAZIA).passos) {
      expect(p.titulo.length).toBeGreaterThan(5);
      expect(p.descricao.length).toBeGreaterThan(20);
    }
  });
});
