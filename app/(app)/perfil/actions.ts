"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mensagemDeErroDeSenha, validarNovaSenha } from "@/lib/senha";

export type ProfileFormState = { error: string | null; success?: boolean };

export async function updateOwnProfile(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const instagram = String(formData.get("instagram") ?? "").trim().replace(/^@/, "");
  const cidade = String(formData.get("cidade") ?? "").trim();
  const dataEntrada = String(formData.get("data_entrada") ?? "").trim();

  if (!fullName) {
    return { error: "Nome não pode ficar em branco." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
      bio: bio || null,
      instagram: instagram || null,
      cidade: cidade || null,
      data_entrada: dataEntrada || null,
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/perfil");
  return { error: null, success: true };
}

export async function updateAvatarUrl(url: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { error: null };
}

export async function updateCoverUrl(url: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const { error } = await supabase.from("profiles").update({ cover_url: url }).eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/perfil");
  return { error: null };
}

/** Troca a senha de quem está logado. Pede a senha atual: quem pegou um celular desbloqueado não troca a senha da conta. */
export async function trocarSenha(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const atual = String(formData.get("atual") ?? "");
  const nova = String(formData.get("password") ?? "");
  const confirmacao = String(formData.get("confirm") ?? "");

  const mensagem = validarNovaSenha(nova, confirmacao);
  if (mensagem) {
    return { error: mensagem };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const { error: erroSenhaAtual } = await supabase.auth.signInWithPassword({ email: user.email, password: atual });
  if (erroSenhaAtual) {
    return {
      error: erroSenhaAtual.code === "invalid_credentials" ? "Senha atual incorreta." : mensagemDeErroDeSenha(erroSenhaAtual.code),
    };
  }

  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) {
    return { error: mensagemDeErroDeSenha(error.code) };
  }

  // Outros aparelhos conectados com a senha antiga saem; este continua.
  await supabase.auth.signOut({ scope: "others" });

  return { error: null, success: true };
}
