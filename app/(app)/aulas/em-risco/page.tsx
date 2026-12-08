import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, MessageCircle, UserCheck } from "lucide-react";
import { requireProfile } from "@/lib/supabase/current-user";
import { createClient } from "@/lib/supabase/server";
import { getAlunosEmRisco, getDiasDesdeUltimoLembrete } from "@/lib/queries/risco";
import {
  excessoDeRisco,
  JANELA_DIAS,
  LIMITES_DISPONIVEIS,
  parseLimiteDias,
  type AlunoEmRisco,
} from "@/lib/risco";
import { iniciarConversa } from "@/app/(app)/chat/dm-actions";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { LembreteButton } from "./lembrete-button";

function formatarData(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

function descreverSituacao(aluno: AlunoEmRisco): string {
  switch (aluno.situacao) {
    case "ultima_presenca":
      return `Última aula em ${formatarData(aluno.ultimaPresenca!)} · há ${aluno.diasSemTreinar} dias`;
    case "nunca_veio":
      return `Ainda não treinou · matriculado há ${aluno.diasSemTreinar} dias`;
    case "fora_da_janela":
      return `Sem presença nos últimos ${JANELA_DIAS} dias`;
  }
}

export default async function AlunosEmRiscoPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const profile = await requireProfile();
  if (profile.role !== "dono" && profile.role !== "professor") redirect("/");

  const { dias } = await searchParams;
  const limiteDias = parseLimiteDias(dias);
  const ehDono = profile.role === "dono";

  const supabase = await createClient();

  let resultado: Awaited<ReturnType<typeof getAlunosEmRisco>>;
  try {
    resultado = await getAlunosEmRisco(supabase, { limiteDias });
  } catch {
    return (
      <div>
        <PageHeader title="Alunos em risco" />
        <EmptyState icon={AlertTriangle} message="Não foi possível carregar a lista agora. Tente de novo em instantes." />
      </div>
    );
  }

  const { emRisco, totalAtivos, hoje } = resultado;

  // O aviso de "já mandei" é complemento: se falhar, a lista continua funcionando.
  let diasDesdeLembrete: Record<string, number> = {};
  if (ehDono && emRisco.length > 0) {
    try {
      diasDesdeLembrete = await getDiasDesdeUltimoLembrete(
        supabase,
        emRisco.map((a) => a.alunoId),
        hoje,
      );
    } catch {
      diasDesdeLembrete = {};
    }
  }

  const filtros = LIMITES_DISPONIVEIS.includes(limiteDias as (typeof LIMITES_DISPONIVEIS)[number])
    ? [...LIMITES_DISPONIVEIS]
    : [...LIMITES_DISPONIVEIS, limiteDias].sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alunos em risco"
        subtitle={
          ehDono
            ? `Matriculados sem treinar há ${limiteDias} dias ou mais`
            : `Alunos das suas turmas sem treinar há ${limiteDias} dias ou mais`
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-900/60">Sem treinar há</span>
        {filtros.map((valor) => (
          <Link
            key={valor}
            href={`/aulas/em-risco?dias=${valor}`}
            aria-current={valor === limiteDias ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm font-semibold transition ${
              valor === limiteDias
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-ink-900/15 bg-white text-ink-900 hover:border-ink-900/30"
            }`}
          >
            {valor} dias
          </Link>
        ))}
        <span className="ml-auto text-sm text-ink-900/50">
          {emRisco.length} de {totalAtivos} {totalAtivos === 1 ? "aluno" : "alunos"}
        </span>
      </div>

      {excessoDeRisco(emRisco.length, totalAtivos) && (
        <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Mais da metade dos alunos aparece em risco. Antes de agir, confira se as chamadas e os check-ins estão
            sendo registrados e se não houve recesso ou feriado prolongado.
          </p>
        </div>
      )}

      {totalAtivos === 0 ? (
        <EmptyState icon={UserCheck} message="Nenhum aluno matriculado em turma ativa." />
      ) : emRisco.length === 0 ? (
        <EmptyState icon={UserCheck} message={`Ninguém está há ${limiteDias} dias ou mais sem treinar.`} />
      ) : (
        <ul className="space-y-3">
          {emRisco.map((aluno) => (
            <li key={aluno.alunoId}>
              <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar fullName={aluno.nome} avatarUrl={aluno.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/membros/${aluno.alunoId}`} className="font-semibold text-ink-950 hover:text-brand-700">
                        {aluno.nome}
                      </Link>
                      <Badge tone={aluno.nivel === "critico" ? "danger" : "warning"}>
                        {aluno.nivel === "critico" ? "Crítico" : "Atenção"}
                      </Badge>
                      {aluno.role === "aluno_menor" && <Badge>Menor de idade</Badge>}
                    </div>
                    <p className="text-sm text-ink-900/60">{descreverSituacao(aluno)}</p>
                    <p className="text-xs text-ink-900/40">{aluno.turmas.join(" · ")}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                  <form action={iniciarConversa.bind(null, aluno.alunoId)}>
                    <Button type="submit" variant="secondary" size="sm">
                      <MessageCircle className="h-4 w-4" />
                      Chamar no chat
                    </Button>
                  </form>
                  {ehDono && (
                    <LembreteButton alunoId={aluno.alunoId} diasDesdeUltimo={diasDesdeLembrete[aluno.alunoId] ?? null} />
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-ink-900/40">
        Conta as presenças registradas na chamada ou no check-in por QR.
        {ehDono ? "" : " Você vê só os alunos das turmas que leciona."}
      </p>
    </div>
  );
}
