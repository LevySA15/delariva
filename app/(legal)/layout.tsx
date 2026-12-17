import Image from "next/image";
import Link from "next/link";

// Layout de leitura dos documentos legais: mais largo que o das telas de entrada, mesma identidade escura.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink-950 px-4 py-8 text-white/80 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" aria-label="Voltar ao início do sistema">
            <Image src="/logo/badge.png" alt="DELARIVA" width={56} height={56} className="h-14 w-14" priority />
          </Link>
          <nav className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm">
            <Link href="/termos" className="text-white/60 hover:text-white hover:underline">
              Termos de Uso
            </Link>
            <Link href="/privacidade" className="text-white/60 hover:text-white hover:underline">
              Política de Privacidade
            </Link>
            <Link href="/excluir-conta" className="text-white/60 hover:text-white hover:underline">
              Excluir conta
            </Link>
          </nav>
        </header>
        <main className="rounded-lg border border-white/10 bg-ink-900 p-5 shadow-2xl sm:p-10">{children}</main>
      </div>
    </div>
  );
}
