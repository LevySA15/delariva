"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Copia o texto do arquivo que já está na página (#conteudo-json). Existe porque o app Android não baixa
// arquivos: quem está no app consegue, no mínimo, copiar tudo e colar onde quiser.
export function CopiarDados() {
  const [situacao, setSituacao] = useState<"parado" | "copiado" | "falhou">("parado");

  async function copiar() {
    const texto = document.getElementById("conteudo-json")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(texto);
      setSituacao("copiado");
    } catch {
      setSituacao("falhou");
    }
    setTimeout(() => setSituacao("parado"), 3000);
  }

  return (
    <Button type="button" variant="secondary" onClick={copiar}>
      {situacao === "copiado" ? "Copiado!" : situacao === "falhou" ? "Não consegui copiar" : "Copiar tudo"}
    </Button>
  );
}
