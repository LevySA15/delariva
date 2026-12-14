"use client";

import { useActionState } from "react";
import { trocarSenha, type ProfileFormState } from "./actions";
import { Field, inputClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SENHA_MINIMA } from "@/lib/senha";

const initialState: ProfileFormState = { error: null };

export function SenhaForm() {
  const [state, formAction, pending] = useActionState(trocarSenha, initialState);

  return (
    <form
      action={formAction}
      className="max-w-md space-y-4 rounded-lg border border-ink-900/10 bg-white p-6 shadow-sm"
    >
      <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">Trocar senha</h2>

      <Field label="Senha atual" htmlFor="atual">
        <input id="atual" name="atual" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>

      <Field label="Nova senha" htmlFor="nova-senha">
        <input
          id="nova-senha"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={SENHA_MINIMA}
          required
          className={inputClass}
        />
      </Field>

      <Field label="Repita a nova senha" htmlFor="confirmar-senha">
        <input
          id="confirmar-senha"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={SENHA_MINIMA}
          required
          className={inputClass}
        />
      </Field>

      {state.error && <p className="text-sm text-brand-700">{state.error}</p>}
      {state.success && <p className="text-sm text-emerald-600">Senha alterada! Os outros aparelhos foram desconectados.</p>}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Salvando..." : "Trocar senha"}
      </Button>
    </form>
  );
}
