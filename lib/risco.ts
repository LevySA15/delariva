// Regra de "aluno em risco de evasão": matriculado numa turma ativa e sem presença há N dias.
// Função pura (sem banco) para poder ser testada; a leitura das tabelas fica em lib/queries/risco.ts.

import { diasEntre, somarDias } from "./datas";

/** Quantos dias de presença a leitura traz. Além disso, só dá pra dizer "sem presença na janela". */
export const JANELA_DIAS = 120;
export const LIMITE_PADRAO = 14;
export const LIMITES_DISPONIVEIS = [7, 14, 30] as const;
/** Intervalo mínimo (dias de calendário) entre dois lembretes de ausência para o mesmo aluno. */
export const DIAS_ENTRE_LEMBRETES = 3;
const LIMITE_MIN = 7;
const LIMITE_MAX = 90;

export type MatriculaRisco = {
  alunoId: string;
  nome: string;
  avatarUrl: string | null;
  role: "aluno" | "aluno_menor";
  turmaNome: string;
  dataMatricula: string; // YYYY-MM-DD
};

export type PresencaRisco = { alunoId: string; data: string }; // só presenças com presente = true

export type SituacaoRisco = "ultima_presenca" | "nunca_veio" | "fora_da_janela";

export type AlunoEmRisco = {
  alunoId: string;
  nome: string;
  avatarUrl: string | null;
  role: "aluno" | "aluno_menor";
  turmas: string[];
  ultimaPresenca: string | null;
  primeiraMatricula: string;
  diasSemTreinar: number;
  nivel: "atencao" | "critico";
  situacao: SituacaoRisco;
};

/** Lê o `?dias=` da URL: inteiro de 7 a 90; qualquer coisa inválida volta ao padrão (14). */
export function parseLimiteDias(valor: string | undefined): number {
  if (valor === undefined) return LIMITE_PADRAO;
  const n = Number.parseInt(valor, 10);
  if (Number.isNaN(n)) return LIMITE_PADRAO;
  return Math.min(LIMITE_MAX, Math.max(LIMITE_MIN, n));
}

/** Quando a maioria aparece "em risco", o problema costuma ser a chamada não registrada ou um recesso. */
export function excessoDeRisco(emRisco: number, totalAtivos: number): boolean {
  return totalAtivos >= 5 && emRisco * 100 >= totalAtivos * 60;
}

/** `diasDesdeUltimo` = dias desde o último lembrete de ausência desse aluno, ou null se nunca houve. */
export function podeEnviarLembrete(diasDesdeUltimo: number | null): boolean {
  return diasDesdeUltimo === null || diasDesdeUltimo >= DIAS_ENTRE_LEMBRETES;
}

type Agrupado = {
  nome: string;
  avatarUrl: string | null;
  role: "aluno" | "aluno_menor";
  turmas: string[];
  primeiraMatricula: string;
};

export function classificarRisco(args: {
  matriculas: MatriculaRisco[];
  presencas: PresencaRisco[];
  hoje: string;
  limiteDias: number;
}): { emRisco: AlunoEmRisco[]; totalAtivos: number } {
  const { matriculas, presencas, hoje, limiteDias } = args;

  const alunos = new Map<string, Agrupado>();
  for (const m of matriculas) {
    const atual = alunos.get(m.alunoId);
    if (!atual) {
      alunos.set(m.alunoId, {
        nome: m.nome,
        avatarUrl: m.avatarUrl,
        role: m.role,
        turmas: [m.turmaNome],
        primeiraMatricula: m.dataMatricula,
      });
      continue;
    }
    if (!atual.turmas.includes(m.turmaNome)) atual.turmas.push(m.turmaNome);
    if (m.dataMatricula < atual.primeiraMatricula) atual.primeiraMatricula = m.dataMatricula;
  }

  // Última presença por aluno. Data futura (relógio errado, aula lançada adiantada) conta como hoje.
  const ultimaPresenca = new Map<string, string>();
  for (const p of presencas) {
    if (!alunos.has(p.alunoId)) continue;
    const data = p.data > hoje ? hoje : p.data;
    const anterior = ultimaPresenca.get(p.alunoId);
    if (!anterior || data > anterior) ultimaPresenca.set(p.alunoId, data);
  }

  const inicioDaJanela = somarDias(hoje, -JANELA_DIAS);
  const emRisco: AlunoEmRisco[] = [];

  for (const [alunoId, aluno] of alunos) {
    const ultima = ultimaPresenca.get(alunoId) ?? null;
    const referencia = ultima ?? aluno.primeiraMatricula;
    const diasSemTreinar = Math.max(0, diasEntre(referencia, hoje));
    if (diasSemTreinar < limiteDias) continue;

    let situacao: SituacaoRisco = "ultima_presenca";
    if (!ultima) situacao = aluno.primeiraMatricula >= inicioDaJanela ? "nunca_veio" : "fora_da_janela";

    emRisco.push({
      alunoId,
      nome: aluno.nome,
      avatarUrl: aluno.avatarUrl,
      role: aluno.role,
      turmas: aluno.turmas,
      ultimaPresenca: ultima,
      primeiraMatricula: aluno.primeiraMatricula,
      diasSemTreinar,
      nivel: diasSemTreinar >= limiteDias * 2 ? "critico" : "atencao",
      situacao,
    });
  }

  emRisco.sort((a, b) => b.diasSemTreinar - a.diasSemTreinar || a.nome.localeCompare(b.nome, "pt-BR"));

  return { emRisco, totalAtivos: alunos.size };
}
