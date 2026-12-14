import Link from "next/link";
import { dataDaVersao } from "@/lib/legal/versao";
import type { Bloco, Documento } from "@/lib/legal/tipos";

function BlocoView({ bloco }: { bloco: Bloco }) {
  if (bloco.tipo === "p") {
    return <p className="leading-relaxed">{bloco.texto}</p>;
  }

  if (bloco.tipo === "lista") {
    return (
      <ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-brand-500">
        {bloco.itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }

  // Tabela: no celular uma tabela de 3 colunas não cabe, então cada linha vira um cartão (1ª coluna = título).
  const [, ...rotulos] = bloco.colunas;
  return (
    <div className="space-y-3">
      {bloco.linhas.map(([titulo, ...celulas]) => (
        <div key={titulo} className="rounded-md border border-white/10 bg-ink-950/60 p-4">
          <p className="font-semibold text-white">{titulo}</p>
          <dl className="mt-2 space-y-2 text-sm">
            {celulas.map((celula, i) => (
              <div key={rotulos[i]}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-white/40">{rotulos[i]}</dt>
                <dd className="leading-relaxed text-white/80">{celula}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

export function DocumentoLegal({ doc, outro }: { doc: Documento; outro: { href: string; texto: string } }) {
  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="font-display text-2xl font-semibold uppercase tracking-wide text-white sm:text-3xl">{doc.titulo}</h1>
        <p className="text-xs uppercase tracking-wide text-white/40">Versão de {dataDaVersao()}</p>
        <p className="leading-relaxed text-white/70">{doc.resumo}</p>
      </header>

      <nav aria-label="Índice" className="rounded-md border border-white/10 p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/40">Neste documento</p>
        <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {doc.secoes.map((secao) => (
            <li key={secao.id}>
              <a href={`#${secao.id}`} className="text-brand-500 hover:underline">
                {secao.titulo}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {doc.secoes.map((secao) => (
        <section key={secao.id} id={secao.id} className="scroll-mt-6 space-y-3">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">{secao.titulo}</h2>
          {secao.blocos.map((bloco, i) => (
            <BlocoView key={i} bloco={bloco} />
          ))}
        </section>
      ))}

      <footer className="border-t border-white/10 pt-6 text-sm text-white/60">
        Veja também:{" "}
        <Link href={outro.href} className="font-medium text-brand-500 hover:underline">
          {outro.texto}
        </Link>
      </footer>
    </article>
  );
}
