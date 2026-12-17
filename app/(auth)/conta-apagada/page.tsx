import { redirect } from "next/navigation";
import { formatarDiaBrasilia } from "@/lib/datas";
import { rotuloDeDias, situacaoDaRecuperacao } from "@/lib/exclusao";
import { logout } from "@/lib/supabase/actions";
import { requireProfile } from "@/lib/supabase/current-user";
import { RecuperarContaForm } from "./recuperar-conta-form";

// A tela que a pessoa vê depois de apagar a conta (e toda vez que entra de novo dentro dos 30 dias): diz até quando dá
// para recuperar, e só isso. Qualquer outra página manda para cá (ver `requireProfile`).
export default async function ContaApagadaPage() {
  const profile = await requireProfile({ permitirContaApagada: true });
  if (!profile.excluida_em) redirect("/");

  const { podeRecuperar, limite, diasRestantes } = situacaoDaRecuperacao(profile.excluida_em);
  const limiteISO = limite.toISOString();
  const ate = `${formatarDiaBrasilia(limiteISO)}, às ${formatarDiaBrasilia(limiteISO, { hour: "2-digit", minute: "2-digit" })}`;

  return (
    <div className="space-y-4">
      <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Conta apagada</h2>

      {podeRecuperar ? (
        <>
          <p className="text-sm text-white/70">
            Você apagou a sua conta. Ela fica guardada por 30 dias e <strong className="text-white">você pode recuperá-la
            até {ate}</strong> (faltam {rotuloDeDias(diasRestantes)}). Depois disso ela é apagada para sempre e não dá
            mais para voltar.
          </p>
          <p className="text-sm text-white/50">
            Ao recuperar, suas matrículas voltam. As fotos de perfil e de capa já foram apagadas e precisam ser enviadas
            de novo.
          </p>
          <RecuperarContaForm />
        </>
      ) : (
        <p className="text-sm text-white/70">
          O prazo de 30 dias para recuperar esta conta acabou. Ela será apagada para sempre nas próximas horas. Para
          voltar a treinar, fale com a academia.
        </p>
      )}

      <form action={logout}>
        <button
          type="submit"
          className="w-full rounded-md border border-white/15 px-3 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/5"
        >
          Sair
        </button>
      </form>
    </div>
  );
}
