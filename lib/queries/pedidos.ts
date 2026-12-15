import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { PedidoPendente } from "@/lib/matricula";

type DB = SupabaseClient<Database>;

/**
 * Pedidos de matrícula que a pessoa logada pode decidir (dono: todos; professor: os das próprias turmas).
 * `falhou` distingue "não há pedidos" de "não consegui ler" (ex.: a migration 0028 ainda não foi aplicada),
 * para a página avisar e o cartão da tela inicial simplesmente não aparecer.
 */
export async function getPedidosPendentes(supabase: DB): Promise<{ pedidos: PedidoPendente[]; falhou: boolean }> {
  const { data, error } = await supabase.rpc("pedidos_pendentes");
  if (error) {
    console.error("[matricula] pedidos_pendentes falhou:", error.code);
    return { pedidos: [], falhou: true };
  }
  return { pedidos: data ?? [], falhou: false };
}
