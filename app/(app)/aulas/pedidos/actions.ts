"use server";

import { createClient } from "@/lib/supabase/server";
import { lerResultado, mensagemDeErroDaDecisao, type ResultadoDaDecisao } from "@/lib/matricula";

export type DecisaoResultado = { resultado: ResultadoDaDecisao; erro: null } | { resultado: null; erro: string };

/** Aceita ou recusa um pedido. Quem pode decidir (dono ou professor da turma) e a vaga da turma são conferidos no banco. */
export async function decidirPedido(pedidoId: string, aceitar: boolean): Promise<DecisaoResultado> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decidir_pedido", { p_pedido_id: pedidoId, p_aceitar: aceitar });

  if (error) {
    console.error("[matricula] decidir_pedido falhou:", error.code);
    return { resultado: null, erro: mensagemDeErroDaDecisao(error.message) };
  }
  const resultado = lerResultado(data);
  if (!resultado) {
    return { resultado: null, erro: mensagemDeErroDaDecisao(null) };
  }
  return { resultado, erro: null };
}
