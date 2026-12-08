"use client";

import { useActionState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { podeEnviarLembrete } from "@/lib/risco";
import { enviarLembreteAusencia, type LembreteState } from "./actions";

const estadoInicial: LembreteState = { error: null };

function textoHa(dias: number): string {
  if (dias === 0) return "hoje";
  if (dias === 1) return "há 1 dia";
  return `há ${dias} dias`;
}

// `diasDesdeUltimo` vem calculado do servidor (null = nunca recebeu lembrete).
export function LembreteButton({ alunoId, diasDesdeUltimo }: { alunoId: string; diasDesdeUltimo: number | null }) {
  const [state, formAction, pending] = useActionState(enviarLembreteAusencia.bind(null, alunoId), estadoInicial);

  const enviado = state.success === true;
  const bloqueado = enviado || !podeEnviarLembrete(diasDesdeUltimo);

  return (
    <form action={formAction} className="flex flex-col items-start gap-1 sm:items-end">
      <Button type="submit" variant="secondary" size="sm" disabled={pending || bloqueado}>
        <BellRing className="h-4 w-4" />
        {pending ? "Enviando..." : "Enviar lembrete"}
      </Button>
      {enviado ? (
        <p className="text-xs text-emerald-700">Lembrete enviado. Chega para quem tem o app e as notificações ligadas.</p>
      ) : diasDesdeUltimo !== null ? (
        <p className="text-xs text-ink-900/50">Último lembrete {textoHa(diasDesdeUltimo)}</p>
      ) : null}
      {state.error && <p className="text-xs text-brand-700">{state.error}</p>}
    </form>
  );
}
