import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CAMINHO_DO_APK, VERSAO_DO_APK } from "@/lib/app-android";

export const metadata: Metadata = { title: "Baixar o app · DELARIVA SAJ" };

const PASSOS: { titulo: string; texto: string }[] = [
  {
    titulo: "Baixe o arquivo",
    texto:
      "Toque no botão vermelho acima. Se o celular avisar que o arquivo “pode danificar o aparelho”, toque em Baixar mesmo assim: esse aviso aparece para qualquer app que não vem da Play Store.",
  },
  {
    titulo: "Abra o arquivo baixado",
    texto: "Toque na notificação “Download concluído” ou procure delariva-saj.apk no app Arquivos, na pasta Downloads.",
  },
  {
    titulo: "Permita a instalação, se o Android pedir",
    texto:
      "Se aparecer “Por segurança, seu celular não está autorizado a instalar apps desta fonte”, toque em Configurações, ative Permitir desta fonte e volte.",
  },
  {
    titulo: "Toque em Instalar",
    texto:
      "Se o Play Protect avisar sobre um app não verificado, toque em Mais detalhes e depois em Instalar mesmo assim.",
  },
  {
    titulo: "Abra o DELARIVA SAJ",
    texto: "Entre com seu e-mail e senha e, quando o Android perguntar, permita as notificações para receber os avisos da academia.",
  },
];

export default function BaixarAppPage() {
  return (
    <div className="min-h-screen bg-ink-950 px-4 py-8 text-white/80 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center gap-4">
          <Image src="/logo/badge.png" alt="DELARIVA" width={56} height={56} className="h-14 w-14" priority />
          <p className="text-xs uppercase tracking-[0.2em] text-white/40">Sistema Acadêmico · SAJ</p>
        </header>

        <main className="space-y-8 rounded-lg border border-white/10 bg-ink-900 p-5 shadow-2xl sm:p-8">
          <section className="space-y-3">
            <h1 className="font-display text-2xl font-semibold uppercase tracking-wide text-white sm:text-3xl">
              Baixar o app
            </h1>
            <p className="leading-relaxed text-white/70">
              O app do DELARIVA SAJ abre o mesmo sistema do site em uma janela própria no seu celular e permite receber
              os avisos da academia.
            </p>
            <a
              href={CAMINHO_DO_APK}
              download="delariva-saj.apk"
              className="block w-full rounded-md bg-brand-600 px-3 py-3 text-center font-semibold text-white transition hover:bg-brand-700"
            >
              Baixar para Android
            </a>
            <p className="text-center text-xs text-white/40">Versão {VERSAO_DO_APK} · só para celulares Android</p>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Como instalar</h2>
            <ol className="space-y-4">
              {PASSOS.map((passo, i) => (
                <li key={passo.titulo} className="flex gap-3">
                  <span
                    aria-hidden
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white"
                  >
                    {i + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="font-semibold text-white">{passo.titulo}</p>
                    <p className="text-sm leading-relaxed text-white/70">{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="space-y-2 rounded-md border border-white/10 bg-ink-950/60 p-4 text-sm leading-relaxed">
            <p className="font-semibold text-white">Atualizações</p>
            <p className="text-white/70">
              O que você vê dentro do app se atualiza sozinho, como no site. Quando sair uma versão nova do próprio app,
              a academia avisa e você baixa de novo nesta mesma página.
            </p>
          </section>

          <p className="text-center text-sm text-white/50">
            Prefere não instalar nada?{" "}
            <Link href="/login" className="text-brand-500 hover:underline">
              Entre pelo navegador
            </Link>
            . Veja também os{" "}
            <Link href="/termos" className="text-brand-500 hover:underline">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="text-brand-500 hover:underline">
              Política de Privacidade
            </Link>
            .
          </p>
        </main>
      </div>
    </div>
  );
}
