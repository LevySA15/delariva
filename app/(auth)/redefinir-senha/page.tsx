"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import { redefinirSenha, type SenhaState } from "../senha-actions";
import { SENHA_MINIMA } from "@/lib/senha";

const initialState: SenhaState = { error: null };

const inputClass =
  "w-full rounded-md border border-white/10 bg-ink-950 px-3 py-2 text-white outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/30";
const labelClass = "text-xs font-semibold uppercase tracking-wide text-white/40";

export default function RedefinirSenhaPage() {
  const [state, formAction, pending] = useActionState(redefinirSenha, initialState);

  if (state.ok) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Senha alterada</h2>
        <p className="text-sm text-white/60">
          Pronto! Se você usa o aplicativo, abra-o e entre com a nova senha. Os outros aparelhos foram desconectados.
        </p>
        <Link
          href="/"
          className="block w-full rounded-md bg-brand-600 px-3 py-2.5 text-center font-semibold text-white transition hover:bg-brand-700"
        >
          Ir para o sistema
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Nova senha</h2>

      <div className="space-y-1.5">
        <label htmlFor="password" className={labelClass}>
          Nova senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={SENHA_MINIMA}
          required
          className={inputClass}
        />
        <p className="text-xs text-white/30">Pelo menos {SENHA_MINIMA} caracteres.</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirm" className={labelClass}>
          Repita a nova senha
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={SENHA_MINIMA}
          required
          className={inputClass}
        />
      </div>

      {state.error && (
        <div className="space-y-2">
          <p className="text-sm text-brand-500">{state.error}</p>
          <Link href="/esqueci-senha" className="inline-block text-xs font-medium text-brand-500 hover:underline">
            Precisa de um novo link?
          </Link>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand-600 px-3 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {pending ? "Salvando..." : "Salvar nova senha"}
      </button>
    </form>
  );
}
