import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { diaDaSemana, hojeISO } from "@/lib/datas";
import { aulasDeHoje, resumirChamada, type ResumoChamada, type TurmaParaChamada } from "@/lib/chamada";

type DB = SupabaseClient<Database>;

export type AulaDeHoje = TurmaParaChamada & { resumo: ResumoChamada };

const COLUNAS_TURMA = "id, nome, horario_inicio, horario_fim, dias_semana, ativo";

type LinhaTurma = {
  id: string;
  nome: string;
  horario_inicio: string;
  horario_fim: string;
  dias_semana: number[];
  ativo: boolean;
};

function paraTurma(t: LinhaTurma): TurmaParaChamada {
  return {
    id: t.id,
    nome: t.nome,
    horarioInicio: t.horario_inicio,
    horarioFim: t.horario_fim,
    diasSemana: t.dias_semana,
    ativo: t.ativo,
  };
}

/**
 * Turmas com aula hoje (dia da semana em Brasília) e o estado da chamada de cada uma.
 * O dono vê todas; os demais veem só as turmas em que são professor/instrutor.
 * Só lê: nunca cria a aula do dia (quem cria é a tela da turma ou o check-in).
 */
export async function getAulasDeHoje(
  supabase: DB,
  quem: { perfilId: string; ehDono: boolean },
): Promise<{ hoje: string; aulas: AulaDeHoje[] }> {
  const hoje = hojeISO();

  let linhas: LinhaTurma[];
  if (quem.ehDono) {
    const { data, error } = await supabase.from("turmas").select(COLUNAS_TURMA).eq("ativo", true);
    if (error) throw error;
    linhas = data ?? [];
  } else {
    const { data, error } = await supabase
      .from("turma_professores")
      .select(`turma:turmas!inner(${COLUNAS_TURMA})`)
      .eq("professor_id", quem.perfilId);
    if (error) throw error;
    linhas = (data ?? []).map((d) => d.turma).filter((t): t is LinhaTurma => t !== null);
  }

  const turmas = aulasDeHoje(linhas.map(paraTurma), diaDaSemana(hoje));
  if (turmas.length === 0) return { hoje, aulas: [] };

  const ids = turmas.map((t) => t.id);
  const [matriculas, aulasRegistradas] = await Promise.all([
    supabase.from("matriculas").select("turma_id").in("turma_id", ids).eq("ativo", true),
    supabase.from("aulas").select("turma_id, presencas(presente)").in("turma_id", ids).eq("data", hoje),
  ]);
  if (matriculas.error) throw matriculas.error;
  if (aulasRegistradas.error) throw aulasRegistradas.error;

  const matriculadosPorTurma = new Map<string, number>();
  for (const m of matriculas.data ?? []) {
    matriculadosPorTurma.set(m.turma_id, (matriculadosPorTurma.get(m.turma_id) ?? 0) + 1);
  }

  const presencasPorTurma = new Map<string, { registros: number; presentes: number }>();
  for (const aula of aulasRegistradas.data ?? []) {
    const atual = presencasPorTurma.get(aula.turma_id) ?? { registros: 0, presentes: 0 };
    for (const p of aula.presencas) {
      atual.registros += 1;
      if (p.presente) atual.presentes += 1;
    }
    presencasPorTurma.set(aula.turma_id, atual);
  }

  return {
    hoje,
    aulas: turmas.map((t) => ({
      ...t,
      resumo: resumirChamada({
        matriculados: matriculadosPorTurma.get(t.id) ?? 0,
        registros: presencasPorTurma.get(t.id)?.registros ?? 0,
        presentes: presencasPorTurma.get(t.id)?.presentes ?? 0,
      }),
    })),
  };
}
