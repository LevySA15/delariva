"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { resumoDaDecisao, type GrupoDeTurma, type PedidoPendente, type ResultadoDaDecisao } from "@/lib/matricula";
import { decidirPedido } from "./actions";

const DIA_E_MES = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

type Decidido = { texto: string; resultado: ResultadoDaDecisao };

export function PedidosLista({ grupos }: { grupos: GrupoDeTurma[] }) {
  // A linha decidida continua na tela, com o resultado (ex.: "turma cheia, foi para a lista de espera"), em vez de sumir.
  const [decididos, setDecididos] = useState<Record<string, Decidido>>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  function decidir(pedido: PedidoPendente, aceitar: boolean) {
    setOcupado(pedido.pedido_id);
    setErros((atual) => ({ ...atual, [pedido.pedido_id]: "" }));
    iniciar(async () => {
      const r = await decidirPedido(pedido.pedido_id, aceitar);
      if (r.erro !== null) {
        setErros((atual) => ({ ...atual, [pedido.pedido_id]: r.erro }));
      } else {
        setDecididos((atual) => ({
          ...atual,
          [pedido.pedido_id]: { resultado: r.resultado, texto: resumoDaDecisao(r.resultado, pedido.aluno_nome) },
        }));
      }
      setOcupado(null);
    });
  }

  return (
    <div className="space-y-6">
      {grupos.map((grupo) => (
        <section key={grupo.turmaId}>
          <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
            {grupo.turmaNome}
          </h2>
          <div className="space-y-2">
            {grupo.pedidos.map((pedido) => {
              const decidido = decididos[pedido.pedido_id];
              const erro = erros[pedido.pedido_id];
              const trabalhando = ocupado === pedido.pedido_id;
              return (
                <Card key={pedido.pedido_id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink-950">{pedido.aluno_nome}</p>
                    {pedido.aluno_menor && <Badge tone="warning">Menor de idade</Badge>}
                    <span className="text-xs text-ink-900/50">pediu em {DIA_E_MES.format(new Date(pedido.created_at))}</span>
                  </div>
                  {decidido ? (
                    <p
                      className={`text-sm font-semibold ${decidido.resultado === "recusado" ? "text-ink-900/60" : "text-emerald-700"}`}
                    >
                      {decidido.texto}
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="success"
                        size="sm"
                        disabled={ocupado !== null}
                        onClick={() => decidir(pedido, true)}
                      >
                        <Check className="h-4 w-4" />
                        {trabalhando ? "Salvando..." : "Aceitar"}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={ocupado !== null}
                        onClick={() => decidir(pedido, false)}
                      >
                        <X className="h-4 w-4" />
                        Recusar
                      </Button>
                    </div>
                  )}
                  {erro && <p className="text-sm text-brand-700">{erro}</p>}
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
