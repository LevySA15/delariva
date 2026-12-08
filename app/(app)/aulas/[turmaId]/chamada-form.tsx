"use client";

import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { idsAlterados, mesclarComServidor, textoPresentes, type ListaChamada } from "@/lib/chamada";
import { registrarPresenca, type ChamadaState } from "./actions";

const estadoInicial: ChamadaState = { error: null };
const INTERVALO_PADRAO_MS = 30_000;

// Lista de presença do dia.
//
// - O envio é feito por onSubmit (e não por <form action>) de propósito: no React 19 um <form action> é
//   resetado ao terminar, e os checkboxes voltavam ao estado de quando a página abriu, mesmo controlados.
// - A tela guarda o que o professor vê (`marcados`) e o que o servidor tinha (`base`). Só o que ele mexeu
//   vai como "alterado" e é gravado por cima; o resto não apaga um check-in por QR feito depois que a
//   página abriu. A lista se atualiza ao voltar para a aba e a cada 30 s, sem perder o que ele mexeu.
export function ChamadaForm({
  turmaId,
  alunos,
  presentesIniciais,
  intervaloAtualizacaoMs = INTERVALO_PADRAO_MS,
}: {
  turmaId: string;
  alunos: { id: string; full_name: string }[];
  presentesIniciais: string[];
  intervaloAtualizacaoMs?: number;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(registrarPresenca.bind(null, turmaId), estadoInicial);
  const alunoIds = alunos.map((a) => a.id);

  const [lista, setLista] = useState<ListaChamada>(() => ({
    marcados: new Set(presentesIniciais),
    base: new Set(presentesIniciais),
  }));
  // A confirmação vale para o que foi salvo; mexer em qualquer checkbox depois a tira da tela.
  const [alterado, setAlterado] = useState(false);

  // O servidor mandou algo novo (atualização da página ou resultado do salvamento): junta com a tela.
  const chaveServidor = [...presentesIniciais].sort().join("|");
  const [chaveVista, setChaveVista] = useState(chaveServidor);
  const [estadoVisto, setEstadoVisto] = useState(state);
  if (chaveServidor !== chaveVista) {
    setChaveVista(chaveServidor);
    const doServidor = new Set(presentesIniciais);
    setLista((atual) => mesclarComServidor(alunoIds, atual, doServidor));
  }
  if (state !== estadoVisto) {
    setEstadoVisto(state);
    if (state.success && state.presentesIds) {
      const doServidor = new Set(state.presentesIds);
      setLista((atual) => mesclarComServidor(alunoIds, atual, doServidor));
    }
  }

  useEffect(() => {
    function atualizar() {
      if (document.visibilityState === "visible") router.refresh();
    }
    const timer = setInterval(atualizar, intervaloAtualizacaoMs);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [router, intervaloAtualizacaoMs]);

  function alternar(alunoId: string) {
    setLista((atual) => {
      const marcados = new Set(atual.marcados);
      if (!marcados.delete(alunoId)) marcados.add(alunoId);
      return { ...atual, marcados };
    });
    setAlterado(true);
  }

  const todosMarcados = alunoIds.length > 0 && alunoIds.every((id) => lista.marcados.has(id));

  function alternarTodos() {
    setLista((atual) => ({ ...atual, marcados: todosMarcados ? new Set() : new Set(alunoIds) }));
    setAlterado(true);
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setAlterado(false);
    const dados = new FormData(evento.currentTarget);
    for (const id of idsAlterados(alunoIds, lista)) dados.append("alterado", id);
    startTransition(() => formAction(dados));
  }

  const salvo = state.success === true && !alterado;

  return (
    <form onSubmit={enviar} className="space-y-1 rounded-lg border border-ink-900/10 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3 pb-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/50">
          {lista.marcados.size} de {alunos.length} marcados
        </p>
        <button
          type="button"
          onClick={alternarTodos}
          className="rounded-md px-2 py-1.5 text-xs font-medium text-brand-600 hover:bg-brand-50"
        >
          {todosMarcados ? "Desmarcar todos" : "Marcar todos"}
        </button>
      </div>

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
            checked={lista.marcados.has(a.id)}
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
