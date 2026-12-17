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

const DATA_PURA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Data para mostrar na tela, no fuso da academia. Aceita um instante do banco ("2026-12-17T02:47:00Z", como created_at),
 * que passa para Brasília, ou uma data pura ("2026-12-16"), que NÃO muda de dia. Sem isso, o servidor (UTC) mostra
 * "dia 17" para quem entrou às 23h47 do dia 16 em Brasília.
 */
export function formatarDiaBrasilia(
  valor: string,
  opcoes: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  const pura = DATA_PURA.test(valor);
  const instante = new Date(pura ? `${valor}T12:00:00Z` : valor);
  return new Intl.DateTimeFormat("pt-BR", { ...opcoes, timeZone: pura ? "UTC" : FUSO_ACADEMIA }).format(instante);
}

/** Data e hora ("16/12/2026, 23:47") de um instante do banco, no fuso da academia. */
export function formatarDataHoraBrasilia(instanteISO: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: FUSO_ACADEMIA,
  }).format(new Date(instanteISO));
}
