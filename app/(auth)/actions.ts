"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { perfilDeCadastro } from "@/lib/cadastro";
import { caminhoInternoSeguro } from "@/lib/redirecionamento";

export type AuthState = { error: string | null };

export async function login(_prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return {
        error: "Confirme seu e-mail antes de entrar — veja o link que enviamos para sua caixa de entrada (e a pasta de spam).",
      };
    }
    if (error.code === "invalid_credentials") {
      return { error: "E-mail ou senha inválidos." };
    }
    return { error: "Não foi possível entrar agora. Tente novamente em instantes." };
  }

  // Volta para onde a pessoa queria ir (ex.: o check-in do QR). Só caminhos internos; o resto vai para o início.
  redirect(caminhoInternoSeguro(String(formData.get("next") ?? "")));
}

export async function signup(_prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "");
  // Só perfis de público; dono e professor são concedidos pelo dono depois (e o banco também barra).
  const role = perfilDeCadastro(formData.get("role"));
  const birthDate = String(formData.get("birth_date") ?? "");

  if (password.length < 6) {
    return { error: "A senha precisa ter pelo menos 6 caracteres." };
  }

  if (role === "aluno_menor" && !birthDate) {
    return { error: "Informe a data de nascimento do aluno menor de idade." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        role,
        birth_date: birthDate || null,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  redirect(`/confirme-email?email=${encodeURIComponent(email)}`);
}
