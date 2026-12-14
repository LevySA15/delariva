"use client";

import Link from "next/link";
import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { confirmarLink } from "../../senha-actions";
import type { SenhaState } from "../../senha-actions";
import type { LinkDeRecuperacao } from "@/lib/senha";

const initialState: SenhaState = { error: null };

export function ConfirmarForm({ link }: { link: LinkDeRecuperacao }) {
  const [state, formAction, pending] = useActionState(confirmarLink, initialState);

  return (
    <form action={formAction} className="space-y-4 text-center">
      {link.tipo === "token_hash" ? (
        <>
          <input type="hidden" name="token_hash" value={link.valor} />
          <input type="hidden" name="type" value="recovery" />
        </>
      ) : (
        <input type="hidden" name="code" value={link.valor} />
      )}

      <KeyRound className="mx-auto h-10 w-10 text-brand-500" />
      <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Criar nova senha</h2>
      <p className="text-sm text-white/60">Clique em continuar para escolher a sua nova senha.</p>

      {state.error && (
        <div className="space-y-2">
          <p className="text-sm text-brand-500">{state.error}</p>
          <Link href="/esqueci-senha" className="inline-block text-sm font-medium text-brand-500 hover:underline">
            Pedir um novo link
          </Link>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand-600 px-3 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {pending ? "Verificando..." : "Continuar"}
      </button>
    </form>
  );
}
