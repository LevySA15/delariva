"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { executarExclusao } from "@/lib/exclusao-fluxo";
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

/**
 * Apaga a conta de quem está logado: ela fica "apagada" por 30 dias e dá para recuperar (`excluir_minha_conta()`,
 * migration 0031); a anonimização definitiva é a rotina diária do banco. A pessoa continua logada e cai na tela
 * /conta-apagada, que explica o prazo e oferece "Recuperar minha conta".
 * A ordem das operações está em `lib/exclusao-fluxo.ts`; aqui só se liga cada passo ao Supabase.
 */
export async function excluirConta(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: "Sessão expirada. Faça login novamente." };
  }
  const { id: userId, email } = user;

  const erro = await executarExclusao(
    {
      consultarBloqueio: async () => {
        const { data, error } = await supabase.rpc("motivo_bloqueio_exclusao");
        return { falhou: error !== null, codigo: data };
      },
      conferirSenha: async (senha) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (!error) return "ok";
        return error.code === "invalid_credentials" ? "incorreta" : "erro";
      },
      listarFotos: async () => {
        const { data, error } = await supabase.storage.from("avatars").list(userId);
        return error ? null : (data ?? []).map((arquivo) => arquivo.name);
      },
      removerFotos: async (caminhos) => {
        const { error } = await supabase.storage.from("avatars").remove(caminhos);
        return error === null;
      },
      excluirNoBanco: async () => {
        const { error } = await supabase.rpc("excluir_minha_conta");
        return error ? { ok: false, mensagem: error.message } : { ok: true };
      },
    },
    userId,
    { confirmacao: formData.get("confirmacao"), senhaAtual: String(formData.get("atual") ?? "") },
  );

  if (erro) {
    return { error: erro };
  }

  // Fora de try/catch: redirect() funciona levantando uma exceção especial.
  redirect("/conta-apagada");
}
