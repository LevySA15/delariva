"use client";

import { useActionState } from "react";
import { Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mensagemDaSituacao } from "@/lib/matricula";
import { pedirMatricula, type PedidoState } from "./actions";

const initialState: PedidoState = { status: "idle" };

export function PedirMatriculaForm({ turmaId }: { turmaId: string }) {
  const [state, formAction, pending] = useActionState(pedirMatricula.bind(null, turmaId), initialState);

  if (state.status === "ok") {
    return (
      <div className="flex flex-col items-center gap-2 text-amber-700">
        <Clock className="h-10 w-10" />
        <p className="text-sm font-semibold">{mensagemDaSituacao("pendente")}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-center gap-3">
      <p className="text-sm text-ink-900/70">Você ainda não está nesta turma.</p>
      {state.status === "erro" && (
        <div className="flex items-center gap-2 text-brand-700">
          <XCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{state.message}</p>
        </div>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enviando..." : "Pedir para entrar"}
      </Button>
    </form>
  );
}
