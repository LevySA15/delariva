"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { pedirRecuperacao, type SenhaState } from "../senha-actions";

const initialState: SenhaState = { error: null };

const inputClass =
  "w-full rounded-md border border-white/10 bg-ink-950 px-3 py-2 text-white outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/30";

export default function EsqueciSenhaPage() {
  const [state, formAction, pending] = useActionState(pedirRecuperacao, initialState);

  if (state.ok) {
    return (
      <div className="space-y-4 text-center">
        <MailCheck className="mx-auto h-10 w-10 text-brand-500" />
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Veja seu e-mail</h2>
        <p className="text-sm text-white/60">
          Se esse e-mail estiver cadastrado, enviamos um link para você criar uma nova senha. Ele vale por pouco tempo e
          só pode ser usado uma vez.
        </p>
        <p className="text-xs text-white/40">Não chegou? Olhe a caixa de spam ou lixo eletrônico e espere um minutinho.</p>
        <Link href="/login" className="inline-block text-sm font-medium text-brand-500 hover:underline">
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Esqueci minha senha</h2>
      <p className="text-sm text-white/60">Digite o e-mail da sua conta e enviamos um link para criar uma nova senha.</p>

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-white/40">
          E-mail
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </div>

      {state.error && <p className="text-sm text-brand-500">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand-600 px-3 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {pending ? "Enviando..." : "Enviar link"}
      </button>

      <p className="text-center text-sm text-white/40">
        Lembrou?{" "}
        <Link href="/login" className="font-medium text-brand-500 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
