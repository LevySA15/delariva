import { describe, expect, it } from "vitest";
import { aulasDeHoje, contarPresentes, resumirChamada, textoPresentes, type TurmaParaChamada } from "./chamada";

const turma = (over: Partial<TurmaParaChamada>): TurmaParaChamada => ({
  id: "t1",
  nome: "Adulto noite",
  horarioInicio: "19:00:00",
  horarioFim: "20:30:00",
  diasSemana: [1, 3],
  ativo: true,
  ...over,
});

describe("aulasDeHoje", () => {
  it("fica só com turmas ativas que têm aula no dia da semana de hoje", () => {
    const turmas = [
      turma({ id: "seg-qua", diasSemana: [1, 3] }),
      turma({ id: "ter-qui", diasSemana: [2, 4] }),
      turma({ id: "inativa", diasSemana: [1], ativo: false }),
    ];
    expect(aulasDeHoje(turmas, 1).map((t) => t.id)).toEqual(["seg-qua"]);
  });

  it("ordena por horário de início e desempata pelo nome", () => {
    const turmas = [
      turma({ id: "c", nome: "Zeta", horarioInicio: "19:00:00" }),
      turma({ id: "a", nome: "Manhã", horarioInicio: "07:00:00" }),
      turma({ id: "b", nome: "Alfa", horarioInicio: "19:00:00" }),
    ];
    expect(aulasDeHoje(turmas, 1).map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("sem aula hoje devolve lista vazia", () => {
    expect(aulasDeHoje([turma({ diasSemana: [2] })], 0)).toEqual([]);
  });

  it("turma sem dias cadastrados nunca aparece", () => {
    expect(aulasDeHoje([turma({ diasSemana: [] })], 1)).toEqual([]);
  });
});

describe("resumirChamada", () => {
  it("sem nenhum registro de presença a chamada está pendente", () => {
    expect(resumirChamada({ matriculados: 12, registros: 0, presentes: 0 })).toEqual({
      estado: "pendente",
      presentes: 0,
      matriculados: 12,
    });
  });

  it("com registros mostra quantos vieram, mesmo que ninguém tenha vindo", () => {
    expect(resumirChamada({ matriculados: 12, registros: 12, presentes: 0 }).estado).toBe("registrada");
    expect(resumirChamada({ matriculados: 12, registros: 12, presentes: 9 })).toEqual({
      estado: "registrada",
      presentes: 9,
      matriculados: 12,
    });
  });

  it("check-in por QR cria só registros de presentes e conta como chamada registrada", () => {
    expect(resumirChamada({ matriculados: 8, registros: 3, presentes: 3 }).estado).toBe("registrada");
  });

  it("turma sem alunos matriculados não tem chamada para fazer", () => {
    expect(resumirChamada({ matriculados: 0, registros: 0, presentes: 0 }).estado).toBe("sem_alunos");
  });
});

describe("textoPresentes", () => {
  it("escreve 'N de M presentes'", () => {
    expect(textoPresentes(9, 12)).toBe("9 de 12 presentes");
    expect(textoPresentes(0, 12)).toBe("0 de 12 presentes");
  });

  it("usa o singular quando a turma só tem um aluno", () => {
    expect(textoPresentes(1, 1)).toBe("1 de 1 presente");
    expect(textoPresentes(0, 1)).toBe("0 de 1 presente");
  });
});

describe("contarPresentes", () => {
  it("conta só quem estava na lista enviada, sem repetir e sem aceitar ids de fora", () => {
    expect(contarPresentes(["a", "b", "c"], ["a", "c", "c", "intruso"])).toBe(2);
  });

  it("ninguém marcado = zero", () => {
    expect(contarPresentes(["a", "b"], [])).toBe(0);
  });
});
