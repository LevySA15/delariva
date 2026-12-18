import { Suspense } from "react";
import { Megaphone, Users, GraduationCap, Swords, Wallet, UserX, ChevronRight, CalendarCheck, UserPlus } from "lucide-react";
import { requireProfile } from "@/lib/supabase/current-user";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS, STATUS_MENSALIDADE_LABELS } from "@/lib/domain";
import { StatCard } from "@/components/stat-card";
import { Card, CardLink } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FaixaBadge } from "@/components/ui/faixa-badge";
import { BarChart } from "@/components/ui/bar-chart";
import { PopupStatCard } from "@/components/popup/popup-card-button";
import { PopupTrigger } from "@/components/popup/popup-trigger";
import { ReceitaChartPopup } from "@/components/popup/receita-chart-popup";
import {
  AlunosPopupContent,
  ProfessoresPopupContent,
  TurmasPopupContent,
  MensalidadesPendentesPopupContent,
  MinhasTurmasPopupContent,
  MeusAlunosPopupContent,
} from "@/components/popup/popup-contents";
import {
  getAlunoStats,
  getDependentes,
  getDonoStats,
  getMensalidadeDoMes,
  getMuralRecente,
  getProfessorStats,
} from "@/lib/queries/dashboard";
import { getReceitaMensal } from "@/lib/queries/financeiro";
import { getAlunosEmRisco } from "@/lib/queries/risco";
import { getAulasDeHoje } from "@/lib/queries/chamada";
import { getPedidosPendentes } from "@/lib/queries/pedidos";
import { getPrimeirosPassos } from "@/lib/queries/primeiros-passos";
import { PrimeirosPassosCard } from "@/components/primeiros-passos-card";
import { textoDoContador } from "@/lib/matricula";
import { textoPresentes } from "@/lib/chamada";
import { Badge } from "@/components/ui/badge";
import { LIMITE_PADRAO } from "@/lib/risco";

export default async function DashboardPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const mural = await getMuralRecente(supabase);

  return (
    <div className="space-y-8">
      <PageHeader title={`Olá, ${profile.full_name.split(" ")[0]}`} subtitle={ROLE_LABELS[profile.role]} showBack={false} />

      {profile.role === "dono" && (
        <Suspense fallback={null}>
          <PrimeirosPassos />
        </Suspense>
      )}

      {(profile.role === "dono" || profile.role === "professor") && (
        <Suspense fallback={null}>
          <PedidosDeMatriculaCard />
        </Suspense>
      )}

      {profile.role !== "responsavel" && (
        <Suspense fallback={null}>
          <AulasDeHojeCard perfilId={profile.id} ehDono={profile.role === "dono"} />
        </Suspense>
      )}

      {profile.role === "dono" && <DonoStats />}
      {profile.role === "professor" && <ProfessorStats professorId={profile.id} />}
      {(profile.role === "aluno" || profile.role === "aluno_menor") && (
        <AlunoStats alunoId={profile.id} isAluno={profile.role === "aluno"} />
      )}
      {profile.role === "responsavel" && <ResponsavelStats responsavelId={profile.id} />}

      <div>
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
          <Megaphone className="h-4 w-4 text-brand-600" />
          Mural de avisos
        </h2>
        {mural.length === 0 ? (
          <EmptyState icon={Megaphone} message="Nenhum aviso publicado ainda." />
        ) : (
          <div className="space-y-3">
            {mural.map((aviso) => (
              <Card key={aviso.id} className="p-4">
                <p className="font-semibold text-ink-950">{aviso.titulo}</p>
                <p className="mt-1 text-sm text-ink-900/60">{aviso.mensagem}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Guia do dono enquanto a academia está sendo montada (Pix, planos, turma, alunos, mensalidades). Some sozinho quando
// os passos obrigatórios estão feitos; se alguma leitura falhar, também some (a tela não depende dele).
async function PrimeirosPassos() {
  const supabase = await createClient();
  const resultado = await getPrimeirosPassos(supabase);
  if (!resultado || resultado.completo) return null;
  return <PrimeirosPassosCard {...resultado} />;
}

// Aviso para quem decide: alunos que escanearam o QR de uma turma e pediram para entrar. Some se não há pedidos
// ou se a leitura falhar (o cartão é um aviso, não pode derrubar a tela inicial).
async function PedidosDeMatriculaCard() {
  const supabase = await createClient();
  const { pedidos, falhou } = await getPedidosPendentes(supabase);
  if (falhou || pedidos.length === 0) return null;

  return (
    <CardLink href="/aulas/pedidos" className="flex items-center gap-3 p-4">
      <UserPlus className="h-5 w-5 shrink-0 text-brand-600" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink-950">{textoDoContador(pedidos.length)}</p>
        <p className="text-xs text-ink-900/50">Toque para aceitar ou recusar</p>
      </div>
      <Badge tone="warning">Decidir</Badge>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-900/30" />
    </CardLink>
  );
}

// Atalho para a chamada: quem dá aula vê as turmas de hoje e toca direto na lista de presença.
// Alunos só veem o cartão se forem instrutores de alguma turma; se a leitura falhar o cartão some.
async function AulasDeHojeCard({ perfilId, ehDono }: { perfilId: string; ehDono: boolean }) {
  const supabase = await createClient();
  let resultado: Awaited<ReturnType<typeof getAulasDeHoje>>;
  try {
    resultado = await getAulasDeHoje(supabase, { perfilId, ehDono });
  } catch {
    return null;
  }
  if (resultado.aulas.length === 0) return null;

  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
        <CalendarCheck className="h-4 w-4 text-brand-600" />
        Aulas de hoje
      </h2>
      <div className="space-y-2">
        {resultado.aulas.map((aula) => (
          <CardLink key={aula.id} href={`/aulas/${aula.id}#chamada`} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink-950">{aula.nome}</p>
              <p className="text-xs text-ink-900/50">
                {aula.horarioInicio.slice(0, 5)} às {aula.horarioFim.slice(0, 5)}
              </p>
            </div>
            {aula.resumo.estado === "pendente" && <Badge tone="warning">Fazer chamada</Badge>}
            {aula.resumo.estado === "registrada" && (
              <Badge tone="success">{textoPresentes(aula.resumo.presentes, aula.resumo.matriculados)}</Badge>
            )}
            {aula.resumo.estado === "sem_alunos" && <Badge tone="neutral">Sem alunos</Badge>}
            <ChevronRight className="h-5 w-5 shrink-0 text-ink-900/30" />
          </CardLink>
        ))}
      </div>
    </div>
  );
}

async function DonoStats() {
  const supabase = await createClient();
  const [stats, receita] = await Promise.all([getDonoStats(supabase), getReceitaMensal(supabase, 6)]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <PopupStatCard
          label="Alunos"
          value={stats.alunos}
          icon={<Users className="h-4 w-4 text-brand-600" strokeWidth={2} />}
          title="Alunos"
          href="/graduacao"
          content={<AlunosPopupContent />}
        />
        <PopupStatCard
          label="Professores"
          value={stats.professores}
          icon={<GraduationCap className="h-4 w-4 text-brand-600" strokeWidth={2} />}
          title="Professores"
          href="/configuracoes/usuarios"
          content={<ProfessoresPopupContent />}
        />
        <PopupStatCard
          label="Turmas ativas"
          value={stats.turmasAtivas}
          icon={<Swords className="h-4 w-4 text-brand-600" strokeWidth={2} />}
          title="Turmas ativas"
          href="/aulas"
          content={<TurmasPopupContent />}
        />
        <PopupStatCard
          label="Mensalidades pendentes"
          value={stats.mensalidadesPendentes}
          hint="mês atual"
          icon={<Wallet className="h-4 w-4 text-brand-600" strokeWidth={2} />}
          title="Mensalidades pendentes"
          href="/financeiro"
          content={<MensalidadesPendentesPopupContent />}
        />
      </div>

      <Suspense fallback={<div className="h-[74px] animate-pulse rounded-lg bg-ink-950/[0.05]" />}>
        <AlunosEmRiscoCard />
      </Suspense>

      <PopupTrigger
        title="Receita paga · últimos 6 meses"
        href="/financeiro/relatorio"
        content={<ReceitaChartPopup data={receita} />}
      >
        <Card className="p-4">
          <p className="mb-4 font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
            Receita paga · últimos 6 meses
          </p>
          <BarChart data={receita} format="moeda" />
        </Card>
      </PopupTrigger>
    </div>
  );
}

// Lê presenças da janela inteira, por isso fica num Suspense: não segura o resto do painel.
// Se a leitura falhar o cartão some em silêncio (a tela completa mostra o erro).
async function AlunosEmRiscoCard() {
  const supabase = await createClient();
  let resultado: Awaited<ReturnType<typeof getAlunosEmRisco>>;
  try {
    resultado = await getAlunosEmRisco(supabase, { limiteDias: LIMITE_PADRAO });
  } catch {
    return null;
  }
  const { emRisco, totalAtivos } = resultado;

  return (
    <CardLink href="/aulas/em-risco" className="flex items-center gap-4 p-4">
      <UserX className="h-6 w-6 shrink-0 text-brand-600" strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/50">Alunos em risco</p>
        <p className="font-display text-xl font-bold text-ink-950">
          {emRisco.length === 0
            ? "Ninguém parado"
            : `${emRisco.length} ${emRisco.length === 1 ? "aluno" : "alunos"} sem treinar`}
        </p>
        <p className="text-xs text-ink-900/40">
          há {LIMITE_PADRAO} dias ou mais · de {totalAtivos} matriculados
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-900/30" />
    </CardLink>
  );
}

async function ProfessorStats({ professorId }: { professorId: string }) {
  const supabase = await createClient();
  const stats = await getProfessorStats(supabase, professorId);

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <PopupStatCard
        label="Minhas turmas"
        value={stats.minhasTurmas}
        icon={<Swords className="h-4 w-4 text-brand-600" strokeWidth={2} />}
        title="Minhas turmas"
        href="/aulas"
        content={<MinhasTurmasPopupContent tipo="professor" id={professorId} />}
      />
      <PopupStatCard
        label="Meus alunos"
        value={stats.meusAlunos}
        icon={<Users className="h-4 w-4 text-brand-600" strokeWidth={2} />}
        title="Meus alunos"
        href="/graduacao"
        content={<MeusAlunosPopupContent professorId={professorId} />}
      />
    </div>
  );
}

async function AlunoStats({ alunoId, isAluno }: { alunoId: string; isAluno: boolean }) {
  const supabase = await createClient();
  const stats = await getAlunoStats(supabase, alunoId);
  const mensalidade = isAluno ? await getMensalidadeDoMes(supabase, alunoId) : null;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <PopupStatCard
        label="Minhas turmas"
        value={stats.minhasTurmas}
        icon={<Swords className="h-4 w-4 text-brand-600" strokeWidth={2} />}
        title="Minhas turmas"
        href="/aulas"
        content={<MinhasTurmasPopupContent tipo="aluno" id={alunoId} />}
      />
      <StatCard
        label="Faixa atual"
        value={stats.faixa ? `${stats.faixa.faixa} · grau ${stats.faixa.grau}` : "—"}
        icon={GraduationCap}
      />
      {isAluno && (
        <StatCard
          label="Mensalidade do mês"
          value={mensalidade ? STATUS_MENSALIDADE_LABELS[mensalidade.status] : "—"}
          icon={Wallet}
        />
      )}
    </div>
  );
}

async function ResponsavelStats({ responsavelId }: { responsavelId: string }) {
  const supabase = await createClient();
  const dependentes = await getDependentes(supabase, responsavelId);

  if (dependentes.length === 0) {
    return (
      <EmptyState
        icon={Users}
        message="Nenhum aluno vinculado a você ainda. Fale com a academia para associar seus dependentes."
      />
    );
  }

  return (
    <div>
      <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-ink-900/60">
        Seus dependentes
      </h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {dependentes.map((dep) => (
          <CardLink key={dep.id} href={`/perfil?aluno=${dep.id}`} className="p-4">
            <p className="font-semibold text-ink-950">{dep.full_name}</p>
            <div className="mt-2">
              {dep.faixa ? <FaixaBadge faixa={dep.faixa.faixa} grau={dep.faixa.grau} /> : <span className="text-sm text-ink-900/40">Sem graduação</span>}
            </div>
          </CardLink>
        ))}
      </div>
    </div>
  );
}
