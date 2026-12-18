"use server";

import { redirect } from "next/navigation";
import { prazoDeRecuperacaoAcabou } from "@/lib/exclusao";
import { createClient } from "@/lib/supabase/server";

export type RecuperarContaState = { error: string | null };

/**
 * Recupera a conta apagada dentro dos 30 dias (`recuperar_minha_conta()`, migration 0031): as matrículas que estavam
 * ativas voltam e a conta sai das listas de "apagadas". Fotos e lista de espera não voltam.
 */
export async function recuperarConta(
  _prevState: RecuperarContaState,
  _formData: FormData,
): Promise<RecuperarContaState> {
  void _formData;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const { error } = await supabase.rpc("recuperar_minha_conta");
  if (error) {
    return {
      error: prazoDeRecuperacaoAcabou(error.message)
        ? "O prazo para recuperar esta conta acabou."
        : "Não foi possível agora. Tente novamente em instantes.",
    };
  }

  // Fora de try/catch: redirect() funciona levantando uma exceção especial.
  redirect("/");
}
