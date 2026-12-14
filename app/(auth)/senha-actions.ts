"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  interpretarLink,
  mensagemDeErroDeSenha,
  normalizarEmail,
  origemDoSite,
  validarNovaSenha,
} from "@/lib/senha";

export type SenhaState = { error: string | null; ok?: boolean };

const SESSAO_EXPIRADA = "Sua sessão expirou. Peça um novo link.";

/** Passo 1: a pessoa informa o e-mail e recebe o link. A resposta de sucesso é igual exista a conta ou não. */
export async function pedirRecuperacao(_prev: SenhaState, formData: FormData): Promise<SenhaState> {
  const email = normalizarEmail(formData.get("email"));
  if (!/^\S+@\S+$/.test(email)) {
    return { error: "Informe o e-mail da sua conta." };
  }

  // `redirectTo` só vale para o link padrão do Supabase (reserva); o modelo de e-mail do sistema usa o endereço do site.
  const cabecalhos = await headers();
  const origem = origemDoSite(
    cabecalhos.get("origin"),
    cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host"),
    cabecalhos.get("x-forwarded-proto"),
  );

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, origem ? { redirectTo: `${origem}/auth/confirmar` } : undefined);

  if (error) {
    console.error("[senha] resetPasswordForEmail falhou:", error.status, error.code);
    return { error: mensagemDeErroDeSenha(error.code) };
  }
  return { error: null, ok: true };
}

/** Passo 2: a pessoa clicou em "Continuar" na página do link; aqui o link é gasto e a sessão de recuperação nasce. */
export async function confirmarLink(_prev: SenhaState, formData: FormData): Promise<SenhaState> {
  const link = interpretarLink(formData.get("token_hash"), formData.get("type"), formData.get("code"));
  if (!link) {
    return { error: "Este link não é válido. Peça um novo." };
  }

  const supabase = await createClient();
  const { error } =
    link.tipo === "token_hash"
      ? await supabase.auth.verifyOtp({ type: "recovery", token_hash: link.valor })
      : await supabase.auth.exchangeCodeForSession(link.valor);

  if (error) {
    return { error: mensagemDeErroDeSenha(error.code) };
  }

  // O destino é fixo: nada que venha na URL decide para onde a pessoa vai.
  redirect("/redefinir-senha");
}

/** Passo 3: com a sessão do link, define a nova senha. */
export async function redefinirSenha(_prev: SenhaState, formData: FormData): Promise<SenhaState> {
  const senha = String(formData.get("password") ?? "");
  const confirmacao = String(formData.get("confirm") ?? "");

  const mensagem = validarNovaSenha(senha, confirmacao);
  if (mensagem) {
    return { error: mensagem };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: SESSAO_EXPIRADA };
  }

  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    return { error: mensagemDeErroDeSenha(error.code) };
  }

  // Quem sabia a senha antiga (ou um aparelho esquecido) perde o acesso; esta sessão continua.
  await supabase.auth.signOut({ scope: "others" });

  return { error: null, ok: true };
}
