import { describe, expect, it } from "vitest";
import { diaDaSemana, diasDesdeTimestamp, diasEntre, hojeISO, somarDias } from "./datas";

describe("hojeISO", () => {
  it("usa a data de Brasília, não a do servidor (UTC)", () => {
    // 01:30 UTC de 09/12 = 22:30 de 08/12 em Brasília
    expect(hojeISO(new Date("2026-12-09T01:30:00Z"))).toBe("2026-12-08");
  });

  it("no meio do dia as duas datas coincidem", () => {
    expect(hojeISO(new Date("2026-12-08T12:00:00Z"))).toBe("2026-12-08");
  });

  it("virada do ano em Brasília", () => {
    expect(hojeISO(new Date("2027-01-01T02:59:00Z"))).toBe("2026-12-31");
    expect(hojeISO(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });
});

describe("diasEntre", () => {
  it("conta dias corridos", () => {
    expect(diasEntre("2026-12-01", "2026-12-08")).toBe(7);
  });

  it("respeita ano bissexto", () => {
    expect(diasEntre("2028-02-28", "2028-03-01")).toBe(2);
  });

  it("é negativo quando a data final é anterior", () => {
    expect(diasEntre("2026-12-08", "2026-12-01")).toBe(-7);
  });
});

describe("somarDias", () => {
  it("cruza a virada de ano", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("aceita dias negativos e cruza o mês", () => {
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("diasDesdeTimestamp", () => {
  it("conta dias de calendário de Brasília, não horas corridas", () => {
    // 23:30 de 05/12 em Brasília (02:30 UTC de 06/12) até 00:10 de 08/12 = 3 dias de calendário
    expect(diasDesdeTimestamp("2026-12-06T02:30:00Z", "2026-12-08")).toBe(3);
  });

  it("no mesmo dia é zero", () => {
    expect(diasDesdeTimestamp("2026-12-08T15:00:00Z", "2026-12-08")).toBe(0);
  });
});

describe("diaDaSemana", () => {
  it("0 = domingo ... 6 = sábado, igual ao dias_semana das turmas", () => {
    expect(diaDaSemana("2026-12-06")).toBe(0); // domingo
    expect(diaDaSemana("2026-12-07")).toBe(1); // segunda
    expect(diaDaSemana("2026-12-08")).toBe(2); // terça
    expect(diaDaSemana("2026-12-12")).toBe(6); // sábado
  });

  it("é uma data de calendário pura, sem depender do fuso", () => {
    expect(diaDaSemana("2027-01-01")).toBe(5); // sexta
    expect(diaDaSemana("2028-02-29")).toBe(2); // bissexto, terça
  });
});
