"use client";

import { useSyncExternalStore } from "react";
import { Share } from "lucide-react";
import { Card } from "@/components/ui/card";
import { situacaoDaInstalacao, type SituacaoDaInstalacao } from "@/lib/instalar-no-app";

// O navegador não muda enquanto a página está aberta: não há o que assinar.
const semAssinatura = () => () => {};

function lerSituacao(): SituacaoDaInstalacao {
  const navegador = navigator as Navigator & { standalone?: boolean };
  return situacaoDaInstalacao({
    userAgent: navegador.userAgent,
    plataforma: navegador.platform,
    pontosDeToque: navegador.maxTouchPoints,
    instalado: navegador.standalone === true || window.matchMedia("(display-mode: standalone)").matches,
  });
}

/** No iPhone, ensina a instalar o sistema na tela de início (o iPhone não tem APK). Em qualquer outro aparelho não aparece. */
export function InstalarNoIphone() {
  // No servidor e na hidratação vale "nenhuma", para não divergir; o navegador troca logo depois.
  const situacao = useSyncExternalStore(semAssinatura, lerSituacao, (): SituacaoDaInstalacao => "nenhuma");
  if (situacao === "nenhuma") return null;

  return (
    <Card className="max-w-md space-y-3 p-6">
      <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
        Instalar no iPhone
      </h2>
      {situacao === "instalar" ? (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-900/80">
          <li>
            Toque em <Share className="inline h-4 w-4 align-text-bottom" aria-label="Compartilhar" /> Compartilhar, na
            barra do Safari.
          </li>
          <li>Role a lista e toque em &ldquo;Adicionar à Tela de Início&rdquo;.</li>
          <li>Toque em &ldquo;Adicionar&rdquo;. O ícone da DELARIVA aparece na tela do celular.</li>
        </ol>
      ) : (
        <p className="text-sm text-ink-900/80">
          Para instalar no iPhone, abra este endereço no Safari e toque em Compartilhar → &ldquo;Adicionar à Tela de
          Início&rdquo;. Neste navegador o iPhone não oferece a instalação.
        </p>
      )}
      <p className="text-xs text-ink-900/50">
        Depois de instalar, abra o app pelo ícone e entre com o seu e-mail e a sua senha uma vez.
      </p>
    </Card>
  );
}
