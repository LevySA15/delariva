"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signup, type AuthState } from "../actions";
import { ROLE_LABELS } from "@/lib/domain";
import { PERFIS_DE_CADASTRO, type PerfilDeCadastro } from "@/lib/cadastro";
import { comDestino } from "@/lib/redirecionamento";

const initialState: AuthState = { error: null };

const inputClass =
  "w-full rounded-md border border-white/10 bg-ink-950 px-3 py-2 text-white outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/30";
const labelClass = "text-xs font-semibold uppercase tracking-wide text-white/40";
const checkboxClass = "mt-0.5 h-4 w-4 shrink-0 accent-brand-600";

/** `next`: para onde voltar depois de entrar (ex.: o check-in do QR), já validado pela página. */
export function CadastroForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signup, initialState);
  const [role, setRole] = useState<PerfilDeCadastro>("aluno");

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-white">Criar conta</h2>

      <div className="space-y-1.5">
        <label htmlFor="full_name" className={labelClass}>
          Nome completo
        </label>
        <input id="full_name" name="full_name" required className={inputClass} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className={labelClass}>
          E-mail
        </label>
        <input id="email" name="email" type="email" required className={inputClass} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className={labelClass}>
          Senha
        </label>
        <input id="password" name="password" type="password" minLength={6} required className={inputClass} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="role" className={labelClass}>
          Perfil
        </label>
        <select
          id="role"
          name="role"
          value={role}
          onChange={(e) => setRole(e.target.value as PerfilDeCadastro)}
          className={inputClass}
        >
          {PERFIS_DE_CADASTRO.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <p className="text-xs text-white/30">
          Vai dar aula? Crie a conta como Aluno e peça ao dono da academia para liberar seu acesso de professor.
        </p>
      </div>

      {role === "aluno_menor" && (
        <div className="space-y-1.5">
          <label htmlFor="birth_date" className={labelClass}>
            Data de nascimento
          </label>
          <input id="birth_date" name="birth_date" type="date" required className={inputClass} />
          <p className="text-xs text-white/30">O vínculo com o responsável é feito depois, em Configurações.</p>
        </div>
      )}

      {role === "aluno_menor" && (
        <label className="flex items-start gap-2 text-sm text-white/70">
          <input type="checkbox" name="autorizacao" required className={checkboxClass} />
          <span>Sou o responsável legal por este aluno menor de 18 anos, ou tenho a autorização do responsável legal.</span>
        </label>
      )}

      <label className="flex items-start gap-2 text-sm text-white/70">
        <input type="checkbox" name="aceite" required className={checkboxClass} />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-500 hover:underline">
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-500 hover:underline">
            Política de Privacidade
          </Link>
          , inclusive o tratamento dos meus dados em servidores fora do Brasil.
        </span>
      </label>

      {state.error && <p className="text-sm text-brand-500">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-brand-600 px-3 py-2.5 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {pending ? "Criando conta..." : "Criar conta"}
      </button>

      <p className="text-center text-sm text-white/40">
        Já tem conta?{" "}
        <Link href={comDestino("/login", next)} className="font-medium text-brand-500 hover:underline">
          Entrar
        </Link>
      </p>

      <p className="text-center text-xs text-white/30">
        <Link href="/termos" target="_blank" rel="noopener noreferrer" className="hover:text-white/60 hover:underline">
          Termos de Uso
        </Link>
        {" · "}
        <Link href="/privacidade" target="_blank" rel="noopener noreferrer" className="hover:text-white/60 hover:underline">
          Política de Privacidade
        </Link>
      </p>
    </form>
  );
}
