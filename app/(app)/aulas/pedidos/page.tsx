import { redirect } from "next/navigation";
import { AlertTriangle, UserPlus } from "lucide-react";
import { requireProfile } from "@/lib/supabase/current-user";
import { createClient } from "@/lib/supabase/server";
import { getPedidosPendentes } from "@/lib/queries/pedidos";
import { agruparPorTurma } from "@/lib/matricula";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PedidosLista } from "./pedidos-lista";

export default async function PedidosDeMatriculaPage() {
  const profile = await requireProfile();
  if (profile.role !== "dono" && profile.role !== "professor") redirect("/");

  const supabase = await createClient();
  const { pedidos, falhou } = await getPedidosPendentes(supabase);

  return (
    <div>
      <PageHeader
        title="Pedidos de matrícula"
        subtitle={
          profile.role === "dono"
            ? "Alunos que escanearam o QR de uma turma e pediram para entrar."
            : "Pedidos para as suas turmas."
        }
      />
      {falhou ? (
        <EmptyState icon={AlertTriangle} message="Não foi possível carregar os pedidos agora. Tente de novo em instantes." />
      ) : pedidos.length === 0 ? (
        <EmptyState icon={UserPlus} message="Nenhum pedido esperando decisão." />
      ) : (
        <PedidosLista grupos={agruparPorTurma(pedidos)} />
      )}
    </div>
  );
}
