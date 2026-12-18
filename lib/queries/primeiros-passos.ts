import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { montarPrimeirosPassos, type PrimeirosPassos } from "@/lib/primeiros-passos";

type DB = SupabaseClient<Database>;

// Contagens que alimentam o cartão "Primeiros passos" do dono. Só o dono lê tudo isto (RLS); se qualquer leitura
// falhar devolve null e o cartão some em silêncio, como os outros cartões da tela inicial.
export async function getPrimeirosPassos(supabase: DB): Promise<PrimeirosPassos | null> {
  const [config, planos, turmas, professores, matriculas, mensalidades] = await Promise.all([
    supabase.from("academia_config").select("pix_key").eq("id", true).maybeSingle(),
    supabase.from("planos").select("id", { count: "exact", head: true }).eq("ativo", true),
    // count + a primeira turma (para o passo dos alunos apontar direto ao QR dela)
    supabase.from("turmas").select("id", { count: "exact" }).eq("ativo", true).order("created_at").limit(1),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "professor")
      .is("excluida_em", null),
    supabase.from("matriculas").select("id", { count: "exact", head: true }).eq("ativo", true),
    supabase.from("mensalidades").select("id", { count: "exact", head: true }),
  ]);

  if (config.error || planos.error || turmas.error || professores.error || matriculas.error || mensalidades.error) {
    return null;
  }

  return montarPrimeirosPassos({
    pixConfigurado: (config.data?.pix_key ?? "").trim() !== "",
    planosAtivos: planos.count ?? 0,
    turmasAtivas: turmas.count ?? 0,
    professores: professores.count ?? 0,
    matriculasAtivas: matriculas.count ?? 0,
    mensalidades: mensalidades.count ?? 0,
    primeiraTurmaId: turmas.data?.[0]?.id ?? null,
  });
}
