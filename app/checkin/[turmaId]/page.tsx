import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/current-user";
import { createClient } from "@/lib/supabase/server";
import { getTurma } from "@/lib/queries/turmas";
import { lerSituacao } from "@/lib/matricula";
import { CheckinCartao } from "./checkin-cartao";

export default async function CheckinPage({
  params,
}: {
  params: Promise<{ turmaId: string }>;
}) {
  const { turmaId } = await params;
  await requireProfile();
  const supabase = await createClient();

  // Quem ainda não está matriculado não consegue ler a turma (regra do banco), então a situação vem de uma função
  // que devolve só o necessário: nome, horário e o que a pessoa pode fazer aqui.
  const { data, error } = await supabase.rpc("situacao_checkin", { p_turma_id: turmaId }).maybeSingle();

  if (error) {
    // Função ausente (migration 0028 ainda não aplicada) ou falha: segue como antes, só para quem já é da turma.
    console.error("[checkin] situacao_checkin falhou:", error.code);
    const turma = await getTurma(supabase, turmaId);
    if (!turma) notFound();
    return <CheckinCartao turmaId={turmaId} turma={turma} situacao="matriculado" />;
  }
  if (!data) notFound();

  // Valor desconhecido (banco e app fora de compasso): cai no caminho antigo, em que o servidor confere a matrícula.
  const situacao = lerSituacao(data.situacao) ?? "matriculado";
  const turma = {
    nome: data.turma_nome,
    dias_semana: data.dias_semana,
    horario_inicio: data.horario_inicio,
    horario_fim: data.horario_fim,
  };
  return <CheckinCartao turmaId={turmaId} turma={turma} situacao={situacao} />;
}
