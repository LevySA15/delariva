"use client";

import { useActionState } from "react";
import { recuperarConta, type RecuperarContaState } from "./actions";

const initialState: RecuperarContaState = { error: null };

export function RecuperarContaForm() {
  const [state, formAction, pending] = useActionState(recuperarConta, initialState);

  return (
    <form action={formAction} className="space-y-2">
      {state.error && <p className="text-sm text-brand-500">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand-600 px-3 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {pending ? "Recuperando..." : "Recuperar minha conta"}
      </button>
    </form>
  );
}
