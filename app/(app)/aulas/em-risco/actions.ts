"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { diasDesdeTimestamp, hojeISO } from "@/lib/datas";
import { DIAS_ENTRE_LEMBRETES, podeEnviarLembrete } from "@/lib/risco";

export type LembreteState = { error: string | null; success?: boolean };

// Envia UM lembrete de ausência a UM aluno, por clique do dono. A notificação vira uma linha em
// notificacoes_enviadas; o gatilho do banco (notificar_push) é quem faz o envio pelo FCM.
// Só chega a quem instalou o app Android e liberou as notificações.
// Uso: useActionState(enviarLembreteAusencia.bind(null, alunoId), { error: null })
export async function enviarLembreteAusencia(alunoId: string): Promise<LembreteState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Não autenticado." };

  const { data: quemEnvia } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (quemEnvia?.role !== "dono") return { error: "Apenas o dono pode enviar lembretes." };

  const { data: aluno } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", alunoId)
    .in("role", ["aluno", "aluno_menor"])
    .maybeSingle();
  if (!aluno) return { error: "Aluno não encontrado." };

  const { data: ultimo } = await supabase
    .from("notificacoes_enviadas")
    .select("created_at")
    .eq("tipo", "ausencia")
    .contains("destinatarios", [aluno.id])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const diasDesdeUltimo = ultimo ? diasDesdeTimestamp(ultimo.created_at, hojeISO()) : null;
  if (!podeEnviarLembrete(diasDesdeUltimo)) {
    return { error: `Esse aluno já recebeu um lembrete há menos de ${DIAS_ENTRE_LEMBRETES} dias.` };
  }

  const primeiroNome = aluno.full_name.trim().split(/\s+/)[0];

  const { error } = await supabase.from("notificacoes_enviadas").insert({
    autor_id: user.id,
    tipo: "ausencia",
    titulo: "Sentimos sua falta",
    corpo: `Oi, ${primeiroNome}! Faz um tempo que você não aparece nos treinos. Bora voltar essa semana?`,
    destinatarios_count: 1,
    destinatarios: [aluno.id],
  });
  if (error) return { error: error.message };

  // Aluno menor muitas vezes nem usa o app: avisa também os responsáveis vinculados.
  if (aluno.role === "aluno_menor") {
    const { data: vinculos } = await supabase.from("responsaveis_alunos").select("responsavel_id").eq("aluno_id", aluno.id);
    const responsaveis = [...new Set((vinculos ?? []).map((v) => v.responsavel_id))];

    if (responsaveis.length > 0) {
      const { error: erroResponsaveis } = await supabase.from("notificacoes_enviadas").insert({
        autor_id: user.id,
        tipo: "ausencia",
        titulo: `${primeiroNome} faz falta nos treinos`,
        corpo: `Faz um tempo que ${primeiroNome} não aparece nos treinos. Vamos ajudar a voltar?`,
        destinatarios_count: responsaveis.length,
        destinatarios: responsaveis,
      });
      if (erroResponsaveis) return { error: erroResponsaveis.message };
    }
  }

  revalidatePath("/aulas/em-risco");
  return { error: null, success: true };
}
