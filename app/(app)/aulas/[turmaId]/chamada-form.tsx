"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { textoPresentes } from "@/lib/chamada";
import { registrarPresenca, type ChamadaState } from "./actions";

const estadoInicial: ChamadaState = { error: null };

// Lista de presença do dia. O envio é feito por onSubmit (e não por <form action>) de propósito: no React 19 um
// <form action> é resetado ao terminar, e os checkboxes voltavam ao estado de quando a página abriu, mesmo
// controlados. Assim o estado da tela é sempre a fonte da verdade.
export function ChamadaForm({
  turmaId,
  alunos,
  presentesIniciais,
}: {
  turmaId: string;
  alunos: { id: string; full_name: string }[];
  presentesIniciais: string[];
}) {
  const [state, formAction, pending] = useActionState(registrarPresenca.bind(null, turmaId), estadoInicial);
  const [marcados, setMarcados] = useState(() => new Set(presentesIniciais));
  // A confirmação vale para o que foi salvo; mexer em qualquer checkbox depois a tira da tela.
  const [alterado, setAlterado] = useState(false);

  function alternar(alunoId: string) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (!novo.delete(alunoId)) novo.add(alunoId);
      return novo;
    });
    setAlterado(true);
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setAlterado(false);
    const dados = new FormData(evento.currentTarget);
    startTransition(() => formAction(dados));
  }

  const salvo = state.success === true && !alterado;

  return (
    <form
      onSubmit={enviar}
      className="space-y-1 rounded-lg border border-ink-900/10 bg-white p-4 shadow-sm"
    >
      {alunos.map((a) => (
        <label
          key={a.id}
          className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-ink-900/80 hover:bg-ink-950/[0.03]"
        >
          <input type="hidden" name="aluno_id" value={a.id} />
          <input
            type="checkbox"
            name="presente"
            value={a.id}
            checked={marcados.has(a.id)}
            onChange={() => alternar(a.id)}
            className="h-4 w-4 accent-brand-600"
          />
          {a.full_name}
        </label>
      ))}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Salvando..." : "Salvar chamada"}
        </Button>
        <div aria-live="polite" className="text-sm">
          {salvo && (
            <p className="flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Chamada salva: {textoPresentes(state.presentes ?? 0, state.total ?? alunos.length)}
            </p>
          )}
          {state.error && !pending && (
            <p role="alert" className="flex items-center gap-1.5 font-medium text-brand-700">
              <AlertCircle className="h-4 w-4" />
              {state.error}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
