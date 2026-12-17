"use client";

import Link from "next/link";
import { useActionState } from "react";
import { excluirConta, type ProfileFormState } from "./actions";
import { Field, inputClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { PALAVRA_DE_CONFIRMACAO } from "@/lib/exclusao";

const initialState: ProfileFormState = { error: null };

export function ExcluirContaForm() {
  const [state, formAction, pending] = useActionState(excluirConta, initialState);

  return (
    <form
      action={formAction}
      className="max-w-md space-y-4 rounded-lg border border-ink-900/10 bg-white p-6 shadow-sm"
    >
      <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">Apagar minha conta</h2>

      <p className="text-sm text-ink-900/80">
        Sua conta fica apagada por 30 dias: nesse prazo você pode entrar de novo e recuperá-la. Depois disso ela é
        apagada para sempre, com seus dados pessoais, mensagens, matrículas, avaliações e graduações. As fotos de perfil
        e de capa são apagadas já, e você sai das turmas. Mensalidades e pagamentos continuam registrados na academia,
        sem o seu nome.{" "}
        <Link href="/excluir-conta" className="font-medium text-brand-600 hover:underline">
          Ver os detalhes
        </Link>
      </p>

      <Field label="Senha atual" htmlFor="excluir-senha">
        <input id="excluir-senha" name="atual" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>

      <Field label={`Digite ${PALAVRA_DE_CONFIRMACAO} para confirmar`} htmlFor="excluir-confirmacao">
        <input
          id="excluir-confirmacao"
          name="confirmacao"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          required
          className={inputClass}
        />
      </Field>

      {state.error && <p className="text-sm text-brand-700">{state.error}</p>}

      <Button type="submit" variant="danger" disabled={pending} className="w-full">
        {pending ? "Apagando..." : "Apagar minha conta"}
      </Button>
    </form>
  );
}
