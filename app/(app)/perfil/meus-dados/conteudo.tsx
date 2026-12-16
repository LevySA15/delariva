import { Download } from "lucide-react";
import { montarExportacao, nomeDoArquivo, resumoDoArquivo } from "@/lib/meus-dados";
import { Card } from "@/components/ui/card";
import { CopiarDados } from "./copiar-dados";

// Acima disso o texto não cabe bem na página (e "Copiar tudo" copiaria um pedaço): só o botão de baixar.
const LIMITE_DA_PREVIA = 300_000;

export function Conteudo({ arquivo, agora }: { arquivo: ReturnType<typeof montarExportacao>; agora: Date }) {
  const resumo = resumoDoArquivo(arquivo);
  const texto = JSON.stringify(arquivo, null, 2);
  const cabeNaPagina = texto.length <= LIMITE_DA_PREVIA;
  const geradoEm = agora.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

  return (
    <>
      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">O que tem no arquivo</h2>
          <ul className="mt-3 space-y-1 text-sm text-ink-900">
            <li>Seu perfil e os dados do seu cadastro</li>
            {resumo.map((linha) => (
              <li key={linha.grupo}>
                {linha.rotulo}: <span className="font-semibold">{linha.quantidade}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-900/50">Gerado em {geradoEm} (horário de Brasília).</p>
        </div>

        <div className="flex flex-wrap gap-3">
          {/* Link comum (não next/link): é um arquivo, não uma página. */}
          <a
            href="/perfil/meus-dados/arquivo"
            download={nomeDoArquivo(agora)}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold tracking-tight text-white transition hover:bg-brand-700"
          >
            <Download className="h-4 w-4" />
            Baixar arquivo (.json)
          </a>
          {cabeNaPagina && <CopiarDados />}
        </div>

        <p className="text-xs text-ink-900/50">
          No aplicativo do celular o download pode não funcionar. Nesse caso use &quot;Copiar tudo&quot; ou abra o site no navegador.
        </p>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">O que não está no arquivo</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-900/80">
          {arquivo.sobre.nao_inclui.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-ink-900">Ver o conteúdo aqui</summary>
          {cabeNaPagina ? (
            <pre
              id="conteudo-json"
              className="mt-4 max-h-[32rem] overflow-auto rounded-md bg-ink-950/[0.04] p-4 text-xs leading-relaxed text-ink-900"
            >
              {texto}
            </pre>
          ) : (
            <p className="mt-4 text-sm text-ink-900/70">
              O conteúdo é grande demais para mostrar aqui. Use o botão &quot;Baixar arquivo&quot;.
            </p>
          )}
        </details>
      </Card>
    </>
  );
}
