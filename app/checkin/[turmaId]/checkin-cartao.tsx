import { Clock, Info, XCircle } from "lucide-react";
import { DIAS_SEMANA_LABELS } from "@/lib/domain";
import { mensagemDaSituacao, type SituacaoCheckin } from "@/lib/matricula";
import { CheckinForm } from "./checkin-form";
import { PedirMatriculaForm } from "./pedir-matricula-form";

export type TurmaDoCheckin = {
  nome: string;
  dias_semana: number[];
  horario_inicio: string;
  horario_fim: string;
};

const AVISOS = {
  pendente: { Icone: Clock, cor: "text-amber-700" },
  lista_espera: { Icone: Clock, cor: "text-amber-700" },
  recusado: { Icone: XCircle, cor: "text-brand-700" },
  turma_inativa: { Icone: Info, cor: "text-ink-900/60" },
  nao_pode_pedir: { Icone: Info, cor: "text-ink-900/60" },
} as const;

/** O cartão da tela do QR: a turma e, conforme a situação da pessoa, o botão de presença, o de pedir ou um aviso. */
export function CheckinCartao({
  turmaId,
  turma,
  situacao,
}: {
  turmaId: string;
  turma: TurmaDoCheckin;
  situacao: SituacaoCheckin;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 p-6">
      <div className="w-full max-w-sm rounded-lg border border-ink-900/10 bg-white p-8 text-center shadow-2xl">
        <p className="font-display text-lg font-bold uppercase tracking-widest text-ink-950">{turma.nome}</p>
        <p className="mt-1 text-sm text-ink-900/50">
          {turma.dias_semana.map((d) => DIAS_SEMANA_LABELS[d]).join(", ")} · {turma.horario_inicio.slice(0, 5)} às{" "}
          {turma.horario_fim.slice(0, 5)}
        </p>
        <div className="mt-6">
          {situacao === "matriculado" && <CheckinForm turmaId={turmaId} />}
          {situacao === "pode_pedir" && <PedirMatriculaForm turmaId={turmaId} />}
          {situacao !== "matriculado" && situacao !== "pode_pedir" && (
            <div className={`flex flex-col items-center gap-2 ${AVISOS[situacao].cor}`}>
              {(() => {
                const { Icone } = AVISOS[situacao];
                return <Icone className="h-10 w-10" />;
              })()}
              <p className="text-sm font-semibold">{mensagemDaSituacao(situacao)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
