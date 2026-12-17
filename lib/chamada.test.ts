import { describe, expect, it } from "vitest";
import {
  aulasDeHoje,
  contarPresentes,
  idsAlterados,
  mesclarComServidor,
  planejarGravacao,
  resumirChamada,
  contarDaChamada,
  textoPresentes,
  type ListaChamada,
  type TurmaParaChamada,
} from "./chamada";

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

const lista = (marcados: string[], base: string[]): ListaChamada => ({
  marcados: new Set(marcados),
  base: new Set(base),
});

describe("idsAlterados", () => {
  it("nada mexido = nenhum aluno alterado", () => {
    expect(idsAlterados(["a", "b", "c"], lista(["a"], ["a"]))).toEqual([]);
  });

  it("devolve quem foi marcado e quem foi desmarcado em relação ao que a tela mostrava", () => {
    // a estava presente e foi desmarcado; b não estava e foi marcado; c ficou como estava
    expect(idsAlterados(["a", "b", "c"], lista(["b"], ["a"]))).toEqual(["a", "b"]);
  });

  it("segue a ordem da lista de alunos", () => {
    expect(idsAlterados(["c", "b", "a"], lista(["a", "b", "c"], []))).toEqual(["c", "b", "a"]);
  });
});

describe("planejarGravacao", () => {
  it("o que o professor mexeu é sobrescrito; o resto só entra se ainda não existir registro", () => {
    const plano = planejarGravacao(["a", "b", "c"], new Set(["a", "c"]), new Set(["a"]));
    expect(plano.sobrescrever).toEqual([{ alunoId: "a", presente: true }]);
    expect(plano.soInserir).toEqual([
      { alunoId: "b", presente: false },
      { alunoId: "c", presente: true },
    ]);
  });

  it("desmarcar alguém é uma alteração: grava falta por cima", () => {
    const plano = planejarGravacao(["a", "b"], new Set(["b"]), new Set(["a"]));
    expect(plano.sobrescrever).toEqual([{ alunoId: "a", presente: false }]);
  });

  it("nada mexido: tudo vai como 'só inserir' (um check-in por QR já gravado fica intacto)", () => {
    const plano = planejarGravacao(["a", "b"], new Set(), new Set());
    expect(plano.sobrescrever).toEqual([]);
    expect(plano.soInserir).toHaveLength(2);
  });

  it("ids alterados que não estão na lista são ignorados", () => {
    const plano = planejarGravacao(["a"], new Set(["a"]), new Set(["intruso"]));
    expect(plano.sobrescrever).toEqual([]);
    expect(plano.soInserir).toEqual([{ alunoId: "a", presente: true }]);
  });

  it("todo aluno da lista aparece exatamente uma vez, em uma das duas listas", () => {
    const plano = planejarGravacao(["a", "b", "c", "d"], new Set(["b"]), new Set(["a", "d"]));
    const todos = [...plano.sobrescrever, ...plano.soInserir].map((l) => l.alunoId).sort();
    expect(todos).toEqual(["a", "b", "c", "d"]);
  });
});

describe("mesclarComServidor", () => {
  const alunos = ["a", "b", "c"];

  it("aluno que o professor não mexeu adota o que o servidor tem (check-in por QR aparece na tela)", () => {
    const r = mesclarComServidor(alunos, lista([], []), new Set(["b"]));
    expect([...r.marcados]).toEqual(["b"]);
    expect([...r.base]).toEqual(["b"]);
  });

  it("aluno que o professor marcou à mão continua marcado e segue como alterado", () => {
    const r = mesclarComServidor(alunos, lista(["a"], []), new Set(["b"]));
    expect([...r.marcados].sort()).toEqual(["a", "b"]);
    expect(idsAlterados(alunos, r)).toEqual(["a"]);
  });

  it("professor desmarcou quem o servidor diz presente: a escolha dele vale e segue como alterada", () => {
    const r = mesclarComServidor(alunos, lista([], ["b"]), new Set(["b"]));
    expect([...r.marcados]).toEqual([]);
    expect(idsAlterados(alunos, r)).toEqual(["b"]);
  });

  it("depois de salvar (servidor igual à escolha do professor) nada fica alterado", () => {
    const r = mesclarComServidor(alunos, lista(["a", "c"], ["b"]), new Set(["a", "c"]));
    expect([...r.marcados].sort()).toEqual(["a", "c"]);
    expect(idsAlterados(alunos, r)).toEqual([]);
  });

  it("ids que não estão na lista de alunos são ignorados", () => {
    const r = mesclarComServidor(alunos, lista([], []), new Set(["b", "de-fora"]));
    expect([...r.marcados]).toEqual(["b"]);
    expect([...r.base]).toEqual(["b"]);
  });

  it("não altera as entradas", () => {
    const entrada = lista(["a"], []);
    mesclarComServidor(alunos, entrada, new Set(["b"]));
    expect([...entrada.marcados]).toEqual(["a"]);
    expect([...entrada.base]).toEqual([]);
  });
});

describe("contarDaChamada", () => {
  const matriculados = ["a", "b", "c"];

  it("conta registros e presentes de quem está matriculado", () => {
    const presencas = [
      { alunoId: "a", presente: true },
      { alunoId: "b", presente: false },
    ];
    expect(contarDaChamada(matriculados, presencas)).toEqual({ registros: 2, presentes: 1 });
  });

  it("presença de quem saiu da turma (conta excluída, matrícula encerrada) não entra: evita '2 de 1 presente'", () => {
    const presencas = [
      { alunoId: "a", presente: true },
      { alunoId: "saiu", presente: true },
    ];
    expect(contarDaChamada(["a"], presencas)).toEqual({ registros: 1, presentes: 1 });
  });

  it("se só quem saiu tem registro, a chamada de quem ficou continua pendente (sem registros)", () => {
    expect(contarDaChamada(["a"], [{ alunoId: "saiu", presente: true }])).toEqual({ registros: 0, presentes: 0 });
  });

  it("sem presenças devolve zeros", () => {
    expect(contarDaChamada(matriculados, [])).toEqual({ registros: 0, presentes: 0 });
  });
});
