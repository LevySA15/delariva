"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { perfilDeCadastro } from "@/lib/cadastro";
import { caminhoInternoSeguro, comDestino, destinoDeRetorno, enderecoDeConfirmacao } from "@/lib/redirecionamento";
import { origemDoSite } from "@/lib/senha";
import { metadadosDeAceite, validarAceite } from "@/lib/legal/aceite";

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

  // Aceite dos Termos e da Política (e, para menor, a declaração do responsável). O navegador já exige as caixas,
  // mas quem decide é o servidor.
  const erroDeAceite = validarAceite({
    role,
    aceite: formData.get("aceite") === "on",
    autorizacao: formData.get("autorizacao") === "on",
  });
  if (erroDeAceite) {
    return { error: erroDeAceite };
  }

  // Quem veio do QR do check-in volta para ele: o destino segue na tela "confirme o e-mail" e no link do e-mail.
  const next = destinoDeRetorno(formData.get("next"));
  const cabecalhos = await headers();
  const origem = origemDoSite(
    cabecalhos.get("origin"),
    cabecalhos.get("x-forwarded-host") ?? cabecalhos.get("host"),
    cabecalhos.get("x-forwarded-proto"),
  );
  const emailRedirectTo = enderecoDeConfirmacao(origem, next);

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
      data: {
        full_name: fullName,
        role,
        birth_date: birthDate || null,
        // Prova do aceite (quando e qual versão), nos metadados da conta.
        ...metadadosDeAceite(new Date(), role),
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  redirect(comDestino(`/confirme-email?email=${encodeURIComponent(email)}`, next));
}
