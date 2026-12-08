"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getOrCreateAulaHoje } from "@/lib/queries/turmas";
import { contarPresentes } from "@/lib/chamada";

export async function adicionarProfessor(turmaId: string, formData: FormData) {
  const professorId = String(formData.get("professor_id") ?? "");
  if (!professorId) return;

  const supabase = await createClient();
  await supabase
    .from("turma_professores")
    .upsert({ turma_id: turmaId, professor_id: professorId }, { onConflict: "turma_id,professor_id", ignoreDuplicates: true });

  revalidatePath(`/aulas/${turmaId}`);
}

export async function removerProfessor(turmaId: string, professorId: string) {
  const supabase = await createClient();
  await supabase
    .from("turma_professores")
    .delete()
    .eq("turma_id", turmaId)
    .eq("professor_id", professorId);
  revalidatePath(`/aulas/${turmaId}`);
}

export async function matricularAluno(turmaId: string, formData: FormData) {
  const alunoId = String(formData.get("aluno_id") ?? "");
  if (!alunoId) return;

  const supabase = await createClient();

  const { data: turma } = await supabase
    .from("turmas")
    .select("capacidade_maxima")
    .eq("id", turmaId)
    .single();

  if (turma?.capacidade_maxima) {
    const { count } = await supabase
      .from("matriculas")
      .select("id", { count: "exact", head: true })
      .eq("turma_id", turmaId)
      .eq("ativo", true);

    if ((count ?? 0) >= turma.capacidade_maxima) {
      await supabase
        .from("lista_espera")
        .upsert({ turma_id: turmaId, aluno_id: alunoId }, { onConflict: "turma_id,aluno_id", ignoreDuplicates: true });
      revalidatePath(`/aulas/${turmaId}`);
      return;
    }
  }

  await supabase
    .from("matriculas")
    .upsert({ turma_id: turmaId, aluno_id: alunoId, ativo: true }, { onConflict: "turma_id,aluno_id" });
  await supabase.from("lista_espera").delete().eq("turma_id", turmaId).eq("aluno_id", alunoId);

  revalidatePath(`/aulas/${turmaId}`);
}

export async function desmatricularAluno(turmaId: string, alunoId: string) {
  const supabase = await createClient();
  await supabase
    .from("matriculas")
    .update({ ativo: false })
    .eq("turma_id", turmaId)
    .eq("aluno_id", alunoId);

  const { data: proximo } = await supabase
    .from("lista_espera")
    .select("id, aluno_id")
    .eq("turma_id", turmaId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (proximo) {
    await supabase
      .from("matriculas")
      .upsert(
        { turma_id: turmaId, aluno_id: proximo.aluno_id, ativo: true },
        { onConflict: "turma_id,aluno_id" },
      );
    await supabase.from("lista_espera").delete().eq("id", proximo.id);
  }

  revalidatePath(`/aulas/${turmaId}`);
}

export async function promoverDaListaEspera(turmaId: string, alunoId: string) {
  const supabase = await createClient();
  await supabase
    .from("matriculas")
    .upsert({ turma_id: turmaId, aluno_id: alunoId, ativo: true }, { onConflict: "turma_id,aluno_id" });
  await supabase.from("lista_espera").delete().eq("turma_id", turmaId).eq("aluno_id", alunoId);
  revalidatePath(`/aulas/${turmaId}`);
}

export async function removerDaListaEspera(turmaId: string, alunoId: string) {
  const supabase = await createClient();
  await supabase.from("lista_espera").delete().eq("turma_id", turmaId).eq("aluno_id", alunoId);
  revalidatePath(`/aulas/${turmaId}`);
}

export async function atualizarCapacidade(turmaId: string, formData: FormData) {
  const raw = String(formData.get("capacidade_maxima") ?? "").trim();
  const capacidade = raw ? Number(raw) : null;
  if (capacidade !== null && (!Number.isFinite(capacidade) || capacidade <= 0)) return;

  const supabase = await createClient();
  await supabase.from("turmas").update({ capacidade_maxima: capacidade }).eq("id", turmaId);
  revalidatePath(`/aulas/${turmaId}`);
}

export type ChamadaState = {
  error: string | null;
  success?: boolean;
  presentes?: number;
  total?: number;
};

// Usada com useActionState(registrarPresenca.bind(null, turmaId), ...): o React passa (estadoAnterior, formData).
// Devolve o resultado real do banco para a tela confirmar (ou avisar que não salvou).
export async function registrarPresenca(
  turmaId: string,
  ...[, formData]: [ChamadaState, FormData]
): Promise<ChamadaState> {
  const alunoIds = formData.getAll("aluno_id").map((v) => String(v));
  if (alunoIds.length === 0) return { error: "Não há alunos na lista para salvar." };

  const marcados = formData.getAll("presente").map((v) => String(v));
  const presentes = new Set(marcados);

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const aula = await getOrCreateAulaHoje(supabase, turmaId, user?.id ?? null);

    const rows = alunoIds.map((alunoId) => ({
      aula_id: aula.id,
      aluno_id: alunoId,
      presente: presentes.has(alunoId),
      registrado_por: user?.id ?? null,
    }));

    const { error } = await supabase.from("presencas").upsert(rows, { onConflict: "aula_id,aluno_id" });
    if (error) throw error;
  } catch (err) {
    console.error("registrarPresenca falhou", err);
    return { error: "Não foi possível salvar a chamada. Confira a conexão e tente de novo." };
  }

  revalidatePath(`/aulas/${turmaId}`);
  revalidatePath("/");
  return { error: null, success: true, presentes: contarPresentes(alunoIds, marcados), total: alunoIds.length };
}
