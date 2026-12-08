import { describe, expect, it } from "vitest";
import { somarDias } from "./datas";
import {
  classificarRisco,
  excessoDeRisco,
  JANELA_DIAS,
  LIMITE_PADRAO,
  parseLimiteDias,
  podeEnviarLembrete,
  DIAS_ENTRE_LEMBRETES,
  type MatriculaRisco,
  type PresencaRisco,
} from "./risco";

const HOJE = "2026-12-08";
const atras = (dias: number) => somarDias(HOJE, -dias);

function matricula(sobrescrever: Partial<MatriculaRisco> = {}): MatriculaRisco {
  return {
    alunoId: "a1",
    nome: "Ana",
    avatarUrl: null,
    role: "aluno",
    turmaNome: "Adulto Noite",
    dataMatricula: atras(300),
    ...sobrescrever,
  };
}

function presenca(alunoId: string, dias: number): PresencaRisco {
  return { alunoId, data: atras(dias) };
}

function classificar(matriculas: MatriculaRisco[], presencas: PresencaRisco[], limiteDias = 14) {
  return classificarRisco({ matriculas, presencas, hoje: HOJE, limiteDias });
}

describe("classificarRisco", () => {
  it("não marca quem treinou há 3 dias (limite 14)", () => {
    const r = classificar([matricula()], [presenca("a1", 3)]);
    expect(r.emRisco).toEqual([]);
    expect(r.totalAtivos).toBe(1);
  });

  it("marca no limite exato (14 dias) como atenção", () => {
    const r = classificar([matricula()], [presenca("a1", 14)]);
    expect(r.emRisco).toHaveLength(1);
    expect(r.emRisco[0]).toMatchObject({
      alunoId: "a1",
      diasSemTreinar: 14,
      nivel: "atencao",
      situacao: "ultima_presenca",
      ultimaPresenca: atras(14),
    });
  });

  it("não marca com 13 dias", () => {
    expect(classificar([matricula()], [presenca("a1", 13)]).emRisco).toEqual([]);
  });

  it("marca como crítico a partir de 2x o limite (28 dias)", () => {
    expect(classificar([matricula()], [presenca("a1", 27)]).emRisco[0].nivel).toBe("atencao");
    expect(classificar([matricula()], [presenca("a1", 28)]).emRisco[0].nivel).toBe("critico");
  });

  it("usa o maior intervalo certo quando o limite muda (30 dias)", () => {
    expect(classificar([matricula()], [presenca("a1", 20)], 30).emRisco).toEqual([]);
    expect(classificar([matricula()], [presenca("a1", 30)], 30).emRisco).toHaveLength(1);
  });

  it("usa a presença mais recente quando há várias", () => {
    const r = classificar([matricula()], [presenca("a1", 40), presenca("a1", 2), presenca("a1", 90)]);
    expect(r.emRisco).toEqual([]);
  });

  it("aluno recém-matriculado que ainda não veio não é alertado antes do limite", () => {
    const r = classificar([matricula({ dataMatricula: atras(5) })], []);
    expect(r.emRisco).toEqual([]);
    expect(r.totalAtivos).toBe(1);
  });

  it("aluno que se matriculou há 20 dias e nunca veio entra como 'nunca_veio'", () => {
    const r = classificar([matricula({ dataMatricula: atras(20) })], []);
    expect(r.emRisco[0]).toMatchObject({
      diasSemTreinar: 20,
      situacao: "nunca_veio",
      ultimaPresenca: null,
      primeiraMatricula: atras(20),
    });
  });

  it("matrícula mais antiga que a janela e sem presença nela vira 'fora_da_janela'", () => {
    const r = classificar([matricula({ dataMatricula: atras(JANELA_DIAS + 80) })], []);
    expect(r.emRisco[0].situacao).toBe("fora_da_janela");
    expect(r.emRisco[0].nivel).toBe("critico");
  });

  it("aluno em duas turmas: aparece uma vez, turmas sem repetição, conta uma vez no total", () => {
    const r = classificar(
      [
        matricula({ turmaNome: "Adulto Noite" }),
        matricula({ turmaNome: "Competição", dataMatricula: atras(100) }),
        matricula({ turmaNome: "Adulto Noite" }),
      ],
      [presenca("a1", 30)],
    );
    expect(r.totalAtivos).toBe(1);
    expect(r.emRisco).toHaveLength(1);
    expect(r.emRisco[0].turmas).toEqual(["Adulto Noite", "Competição"]);
    expect(r.emRisco[0].primeiraMatricula).toBe(atras(300));
  });

  it("presença em qualquer turma tira o aluno do risco", () => {
    const r = classificar(
      [matricula({ turmaNome: "A" }), matricula({ turmaNome: "B" })],
      [presenca("a1", 1)],
    );
    expect(r.emRisco).toEqual([]);
  });

  it("ordena do mais ausente para o menos ausente", () => {
    const r = classificar(
      [
        matricula({ alunoId: "a1", nome: "Ana" }),
        matricula({ alunoId: "a2", nome: "Beto" }),
        matricula({ alunoId: "a3", nome: "Caio" }),
      ],
      [presenca("a1", 20), presenca("a2", 45), presenca("a3", 30)],
    );
    expect(r.emRisco.map((a) => a.alunoId)).toEqual(["a2", "a3", "a1"]);
  });

  it("desempata dias iguais por nome, para a ordem não mudar entre cargas", () => {
    const r = classificar(
      [matricula({ alunoId: "a2", nome: "Beto" }), matricula({ alunoId: "a1", nome: "Ana" })],
      [presenca("a1", 20), presenca("a2", 20)],
    );
    expect(r.emRisco.map((a) => a.nome)).toEqual(["Ana", "Beto"]);
  });

  it("presença com data futura não deixa os dias negativos", () => {
    const r = classificar([matricula()], [{ alunoId: "a1", data: somarDias(HOJE, 1) }]);
    expect(r.emRisco).toEqual([]);
  });

  it("ignora presença de quem não tem matrícula na lista", () => {
    const r = classificar([matricula()], [presenca("fantasma", 1), presenca("a1", 20)]);
    expect(r.totalAtivos).toBe(1);
    expect(r.emRisco).toHaveLength(1);
  });

  it("sem matrículas não há ninguém em risco", () => {
    expect(classificar([], [presenca("a1", 1)])).toEqual({ emRisco: [], totalAtivos: 0 });
  });

  it("carrega nome, avatar e papel para a tela", () => {
    const r = classificar(
      [matricula({ role: "aluno_menor", avatarUrl: "https://x/y.png", nome: "Bia" })],
      [presenca("a1", 20)],
    );
    expect(r.emRisco[0]).toMatchObject({ nome: "Bia", avatarUrl: "https://x/y.png", role: "aluno_menor" });
  });
});

describe("parseLimiteDias", () => {
  it.each([
    [undefined, LIMITE_PADRAO],
    ["", LIMITE_PADRAO],
    ["abc", LIMITE_PADRAO],
    ["NaN", LIMITE_PADRAO],
    ["3", 7],
    ["0", 7],
    ["-5", 7],
    ["7", 7],
    ["30", 30],
    ["90", 90],
    ["1000", 90],
    ["14.7", 14],
  ])("%j -> %i", (entrada, esperado) => {
    expect(parseLimiteDias(entrada)).toBe(esperado);
  });

  it("o padrão é 14", () => {
    expect(LIMITE_PADRAO).toBe(14);
  });
});

describe("excessoDeRisco", () => {
  it("avisa a partir de 60% com pelo menos 5 alunos ativos", () => {
    expect(excessoDeRisco(3, 5)).toBe(true);
    expect(excessoDeRisco(2, 5)).toBe(false);
    expect(excessoDeRisco(60, 100)).toBe(true);
    expect(excessoDeRisco(59, 100)).toBe(false);
  });

  it("não avisa com poucos alunos, mesmo que todos estejam em risco", () => {
    expect(excessoDeRisco(4, 4)).toBe(false);
    expect(excessoDeRisco(0, 0)).toBe(false);
  });
});

describe("podeEnviarLembrete", () => {
  it("libera quando nunca houve lembrete", () => {
    expect(podeEnviarLembrete(null)).toBe(true);
  });

  it("bloqueia nos primeiros 3 dias e libera a partir do 3º", () => {
    expect(DIAS_ENTRE_LEMBRETES).toBe(3);
    expect(podeEnviarLembrete(0)).toBe(false);
    expect(podeEnviarLembrete(2)).toBe(false);
    expect(podeEnviarLembrete(3)).toBe(true);
    expect(podeEnviarLembrete(10)).toBe(true);
  });
});
