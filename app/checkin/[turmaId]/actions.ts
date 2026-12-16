"use server";

import { createClient } from "@/lib/supabase/server";
import { mensagemDeErroDoPedido } from "@/lib/matricula";

export type CheckinState = { status: "idle" | "ok" | "ja_estava" | "erro"; message?: string };

export async function confirmarCheckin(turmaId: string): Promise<CheckinState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("checkin_qr", { p_turma_id: turmaId }).maybeSingle();

  if (error) {
    if (error.message.includes("nao_matriculado")) {
      return { status: "erro", message: "Você ainda não está matriculado nesta turma. Atualize a página para pedir para entrar." };
    }
    return { status: "erro", message: "Não foi possível registrar sua presença. Tente novamente." };
  }

  return { status: data?.ja_estava_presente ? "ja_estava" : "ok" };
}

export type PedidoState = { status: "idle" | "ok" | "erro"; message?: string };

/** O aluno pede para entrar na turma; quem decide é o dono ou um professor dela (regras no banco, migration 0028). */
export async function pedirMatricula(turmaId: string): Promise<PedidoState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("pedir_matricula", { p_turma_id: turmaId });

  if (error) {
    console.error("[matricula] pedir_matricula falhou:", error.code);
    return { status: "erro", message: mensagemDeErroDoPedido(error.message) };
  }
  return { status: "ok" };
}
