import Link from "next/link";
import { Check, ChevronRight, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PrimeirosPassos } from "@/lib/primeiros-passos";

// Cartão da tela inicial do dono enquanto a academia ainda não está pronta para o uso diário.
// Só mostra: quem decide se aparece é a tela (some quando `completo`).
export function PrimeirosPassosCard({ passos, feitos, total, proximoId }: PrimeirosPassos) {
  const porcentagem = total === 0 ? 0 : Math.round((feitos / total) * 100);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 p-4 pb-3">
        <Rocket className="h-5 w-5 shrink-0 text-brand-600" strokeWidth={2} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-950">Primeiros passos</h2>
          <p className="text-xs text-ink-900/50">Siga na ordem: cada passo abre a tela certa.</p>
        </div>
        <Badge tone={feitos === 0 ? "neutral" : "brand"}>
          {feitos} de {total}
        </Badge>
      </div>

      <div
        role="progressbar"
        aria-label="Primeiros passos concluídos"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={feitos}
        className="mx-4 h-1.5 overflow-hidden rounded-full bg-ink-950/[0.06]"
      >
        <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{ width: `${porcentagem}%` }} />
      </div>

      <ul className="mt-2 divide-y divide-ink-900/5">
        {passos.map((passo) => {
          const proximo = passo.id === proximoId;
          return (
            <li key={passo.id}>
              <Link
                href={passo.href}
                className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-ink-950/[0.03] ${
                  proximo ? "bg-brand-50/60" : ""
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    passo.feito
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : proximo
                        ? "border-brand-600 text-brand-600"
                        : "border-ink-900/25"
                  }`}
                >
                  {passo.feito && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${passo.feito ? "text-ink-900/45 line-through" : "text-ink-950"}`}
                    >
                      {passo.titulo}
                    </span>
                    {passo.feito && <span className="sr-only">(feito)</span>}
                    {passo.opcional && <Badge tone="neutral">opcional</Badge>}
                    {proximo && <Badge tone="brand">próximo</Badge>}
                  </span>
                  {!passo.feito && <span className="mt-0.5 block text-xs text-ink-900/55">{passo.descricao}</span>}
                </span>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-ink-900/30" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
