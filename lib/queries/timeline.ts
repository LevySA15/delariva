import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { labelGrau } from "@/lib/domain";
import { aparenciaDaFaixa } from "@/lib/graus";

type DB = SupabaseClient<Database>;

export type TimelineEvento = {
  data: string;
  tipo: "entrada" | "graduacao";
  titulo: string;
  descricao?: string;
};

function tituloDaGraduacao(faixa: string, grau: number): string {
  if (grau === 0) return `Graduado para faixa ${faixa}`;
  const { etiqueta, descricao } = aparenciaDaFaixa(faixa, grau);
  const coral = etiqueta ? ` — faixa ${descricao}` : "";
  return `${labelGrau(grau)} na faixa ${faixa}${coral}`;
}

// Linha do tempo de marcos do perfil: gerada automaticamente a partir dos
// dados existentes (entrada na academia + histórico de graduações), sem
// exigir nenhum "post" manual da pessoa.
export async function getLinhaDoTempo(supabase: DB, profileId: string, membroDesde: string): Promise<TimelineEvento[]> {
  const { data: graduacoes } = await supabase
    .from("graduacoes")
    .select("data, faixa, grau")
    .eq("aluno_id", profileId)
    .order("data", { ascending: false });

  const eventos: TimelineEvento[] = (graduacoes ?? []).map((g) => ({
    data: g.data,
    tipo: "graduacao",
    titulo: tituloDaGraduacao(g.faixa, g.grau),
  }));

  eventos.push({ data: membroDesde, tipo: "entrada", titulo: "Entrou na academia" });

  return eventos.sort((a, b) => (a.data < b.data ? 1 : -1));
}
