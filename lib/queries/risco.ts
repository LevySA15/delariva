import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { diasDesdeTimestamp, hojeISO, somarDias } from "@/lib/datas";
import {
  classificarRisco,
  JANELA_DIAS,
  type AlunoEmRisco,
  type MatriculaRisco,
  type PresencaRisco,
} from "@/lib/risco";

type DB = SupabaseClient<Database>;

const TAMANHO_PAGINA = 1000;
const MAX_PAGINAS = 50; // trava de segurança: 50 mil linhas

// O PostgREST devolve no máximo `max_rows` linhas por chamada (1000 por padrão no Supabase). Em vez de
// confiar que a página veio "cheia" quando há mais dados, pagina até vir uma página vazia.
async function lerTodasAsPaginas<T>(
  buscar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const todas: T[] = [];
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const de = todas.length;
    const { data, error } = await buscar(de, de + TAMANHO_PAGINA - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    todas.push(...data);
  }
  return todas;
}

/**
 * Alunos matriculados em turma ativa que não aparecem há `limiteDias` dias ou mais.
 * O que cada papel enxerga já vem da RLS: o dono lê tudo; o professor só as turmas que leciona.
 * Lança erro se alguma leitura falhar (a tela decide como mostrar).
 */
export async function getAlunosEmRisco(
  supabase: DB,
  opts: { limiteDias: number },
): Promise<{ emRisco: AlunoEmRisco[]; totalAtivos: number; hoje: string }> {
  const hoje = hojeISO();
  const desde = somarDias(hoje, -JANELA_DIAS);

  const [matriculasRaw, presencasRaw] = await Promise.all([
    lerTodasAsPaginas((de, ate) =>
      supabase
        .from("matriculas")
        .select("id, aluno_id, data_matricula, turmas!inner(nome, ativo), profiles!inner(full_name, avatar_url, role)")
        .eq("ativo", true)
        .eq("turmas.ativo", true)
        .in("profiles.role", ["aluno", "aluno_menor"])
        .order("id")
        .range(de, ate),
    ),
    lerTodasAsPaginas((de, ate) =>
      supabase
        .from("presencas")
        .select("id, aluno_id, aulas!inner(data)")
        .eq("presente", true)
        .gte("aulas.data", desde)
        .order("id")
        .range(de, ate),
    ),
  ]);

  const matriculas: MatriculaRisco[] = matriculasRaw.map((m) => ({
    alunoId: m.aluno_id,
    nome: m.profiles.full_name,
    avatarUrl: m.profiles.avatar_url,
    role: m.profiles.role as "aluno" | "aluno_menor",
    turmaNome: m.turmas.nome,
    dataMatricula: m.data_matricula,
  }));

  const presencas: PresencaRisco[] = presencasRaw.map((p) => ({ alunoId: p.aluno_id, data: p.aulas.data }));

  const { emRisco, totalAtivos } = classificarRisco({ matriculas, presencas, hoje, limiteDias: opts.limiteDias });
  return { emRisco, totalAtivos, hoje };
}

/**
 * Há quantos dias (de calendário, em Brasília) cada aluno recebeu o último lembrete de ausência.
 * Só o dono consegue ler `notificacoes_enviadas`; para os outros papéis volta vazio.
 */
export async function getDiasDesdeUltimoLembrete(
  supabase: DB,
  alunoIds: string[],
  hoje: string,
): Promise<Record<string, number>> {
  if (alunoIds.length === 0) return {};

  const { data, error } = await supabase
    .from("notificacoes_enviadas")
    .select("destinatarios, created_at")
    .eq("tipo", "ausencia")
    .gte("created_at", `${somarDias(hoje, -30)}T00:00:00Z`)
    .overlaps("destinatarios", alunoIds)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const ids = new Set(alunoIds);
  const resultado: Record<string, number> = {};
  for (const n of data ?? []) {
    for (const id of n.destinatarios) {
      // ordenado do mais novo para o mais antigo: o primeiro que aparece é o último lembrete
      if (ids.has(id) && !(id in resultado)) resultado[id] = diasDesdeTimestamp(n.created_at, hoje);
    }
  }
  return resultado;
}
