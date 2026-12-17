import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type DB = SupabaseClient<Database>;

export async function listUsuarios(supabase: DB) {
  const { data } = await supabase.from("profiles").select("*").is("excluida_em", null).order("full_name");
  return data ?? [];
}

export async function listVinculos(supabase: DB) {
  const { data } = await supabase
    .from("responsaveis_alunos")
    .select(
      "id, responsavel:profiles!responsaveis_alunos_responsavel_id_fkey(id, full_name, excluida_em), aluno:profiles!responsaveis_alunos_aluno_id_fkey(id, full_name, excluida_em)",
    )
    .order("id");
  // Vínculo com conta apagada (recuperável por 30 dias, 0031) não aparece na lista.
  return (data ?? []).filter((v) => !v.responsavel?.excluida_em && !v.aluno?.excluida_em);
}

export async function listAlunosMenores(supabase: DB) {
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "aluno_menor")
    .is("excluida_em", null)
    .order("full_name");
  return data ?? [];
}

export async function listResponsaveis(supabase: DB) {
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "responsavel")
    .is("excluida_em", null)
    .order("full_name");
  return data ?? [];
}
