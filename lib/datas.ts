// Datas "de calendário" (YYYY-MM-DD) no fuso da academia. O servidor (Vercel, Supabase) roda em UTC, então
// new Date().getDate() devolve o dia errado depois das 21h em Brasília — por isso tudo passa por aqui.

export const FUSO_ACADEMIA = "America/Sao_Paulo";

const MS_POR_DIA = 24 * 60 * 60 * 1000;

const formatadorDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO_ACADEMIA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data de hoje (YYYY-MM-DD) em Brasília. `agora` existe para os testes. */
export function hojeISO(agora: Date = new Date()): string {
  return formatadorDia.format(agora);
}

function paraUTC(iso: string): number {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return Date.UTC(ano, mes - 1, dia);
}

/** Dias corridos de `deISO` até `ateISO` (negativo se `ateISO` for anterior). */
export function diasEntre(deISO: string, ateISO: string): number {
  return Math.round((paraUTC(ateISO) - paraUTC(deISO)) / MS_POR_DIA);
}

/** Dia da semana de uma data YYYY-MM-DD: 0 = domingo ... 6 = sábado (o mesmo formato de `turmas.dias_semana`). */
export function diaDaSemana(iso: string): number {
  return new Date(paraUTC(iso)).getUTCDay();
}

/** Soma (ou subtrai, com número negativo) dias a uma data YYYY-MM-DD. */
export function somarDias(iso: string, dias: number): string {
  return new Date(paraUTC(iso) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

/** Dias de calendário (em Brasília) entre um timestamp do banco (created_at) e a data `hoje`. */
export function diasDesdeTimestamp(timestampISO: string, hoje: string): number {
  return diasEntre(hojeISO(new Date(timestampISO)), hoje);
}
