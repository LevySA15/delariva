import Link from "next/link";
import { requireProfile } from "@/lib/supabase/current-user";
import { createClient } from "@/lib/supabase/server";
import { buscarMeusDados } from "@/lib/queries/meus-dados";
import { montarExportacao } from "@/lib/meus-dados";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Conteudo } from "./conteudo";

export default async function MeusDadosPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const agora = new Date();

  let arquivo: ReturnType<typeof montarExportacao> | null = null;
  try {
    arquivo = montarExportacao(await buscarMeusDados(supabase, profile.id), agora);
  } catch (erro) {
    console.error("meus-dados: falha ao montar a página", erro instanceof Error ? erro.message : erro);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Meus dados" subtitle="Uma cópia do que o sistema guarda sobre você." />

      {!arquivo ? (
        <Card className="p-5">
          <p className="text-sm text-brand-700">
            Não foi possível reunir os seus dados agora. Tente de novo em alguns instantes.
          </p>
        </Card>
      ) : (
        <Conteudo arquivo={arquivo} agora={agora} />
      )}

      <p className="text-sm text-ink-900/60">
        Para saber para que usamos cada dado e como pedir correção ou exclusão, leia a{" "}
        <Link href="/privacidade" className="font-medium text-brand-600 hover:underline">
          Política de Privacidade
        </Link>
        .
      </p>
    </div>
  );
}
