"use client";

import { useActionState, useState } from "react";
import { registrarGraduacao, type FormState } from "./actions";
import { faixasPorCategoria, type FaixaCategoria } from "@/lib/domain";
import { aparenciaDaFaixa, grausDaFaixa } from "@/lib/graus";
import { Field, inputClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

const initialState: FormState = { error: null };

export function GraduacaoForm({ alunoId, categoriaPadrao }: { alunoId: string; categoriaPadrao: FaixaCategoria }) {
  const [state, formAction, pending] = useActionState(registrarGraduacao.bind(null, alunoId), initialState);
  const [categoria, setCategoria] = useState<FaixaCategoria>(categoriaPadrao);
  const [faixa, setFaixa] = useState<string>(faixasPorCategoria(categoriaPadrao)[0]);
  const [grau, setGrau] = useState(0);
  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <form action={formAction} className="space-y-3 rounded-lg border border-ink-900/10 bg-white p-4 shadow-sm">
      <p className="font-display text-sm font-semibold uppercase tracking-wide text-ink-950">Nova graduação</p>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Categoria" htmlFor="faixa_categoria">
          <select
            id="faixa_categoria"
            name="faixa_categoria"
            value={categoria}
            onChange={(e) => {
              const nova = e.target.value as FaixaCategoria;
              setCategoria(nova);
              setFaixa(faixasPorCategoria(nova)[0]);
              setGrau(0);
            }}
            className={inputClass}
          >
            <option value="adulto">Adulto</option>
            <option value="infantil">Infantil</option>
          </select>
        </Field>

        <Field label="Faixa" htmlFor="faixa">
          <select
            id="faixa"
            name="faixa"
            value={faixa}
            onChange={(e) => {
              const nova = e.target.value;
              setFaixa(nova);
              // trocar para uma faixa com menos graus não pode deixar um grau que ela não tem
              if (!grausDaFaixa(categoria, nova).includes(grau)) setGrau(0);
            }}
            className={inputClass}
          >
            {faixasPorCategoria(categoria).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Grau" htmlFor="grau">
          <select
            id="grau"
            name="grau"
            value={grau}
            onChange={(e) => setGrau(Number(e.target.value))}
            className={inputClass}
          >
            {grausDaFaixa(categoria, faixa).map((g) => {
              const etiqueta = aparenciaDaFaixa(faixa, g).etiqueta;
              return (
                <option key={g} value={g}>
                  {etiqueta ? `${g} (${etiqueta})` : g}
                </option>
              );
            })}
          </select>
        </Field>

        <Field label="Data" htmlFor="data">
          <input id="data" name="data" type="date" defaultValue={hoje} className={inputClass} />
        </Field>
      </div>

      <Field label="Observação" htmlFor="observacao">
        <textarea id="observacao" name="observacao" rows={2} className={inputClass} />
      </Field>

      {state.error && <p className="text-sm text-brand-700">{state.error}</p>}

      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Salvando..." : "Registrar graduação"}
      </Button>
    </form>
  );
}
