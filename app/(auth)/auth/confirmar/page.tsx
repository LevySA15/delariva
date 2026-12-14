import Link from "next/link";
import { Link2Off } from "lucide-react";
import { interpretarLink } from "@/lib/senha";
import { ConfirmarForm } from "./confirmar-form";

// Esta página só mostra um botão: quem gasta o link (uso único) é a ação ao clicar. Assim antivírus e
// pré-visualizadores de e-mail, que abrem o endereço sozinhos, não inutilizam o link antes da pessoa.
export default async function ConfirmarPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[]; code?: string | string[] }>;
}) {
  const { token_hash, type, code } = await searchParams;
  const link = interpretarLink(token_hash, type, code);

  if (!link) {
    return (
      <div className="space-y-4 text-center">
        <Link2Off className="mx-auto h-10 w-10 text-brand-500" />
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Link inválido</h2>
        <p className="text-sm text-white/60">Este link está incompleto ou não é o do e-mail de recuperação de senha.</p>
        <Link href="/esqueci-senha" className="inline-block text-sm font-medium text-brand-500 hover:underline">
          Pedir um novo link
        </Link>
      </div>
    );
  }

  return <ConfirmarForm link={link} />;
}
