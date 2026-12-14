import { VERSAO_LEGAL } from "./versao";

export type EntradaDeAceite = {
  role: string;
  /** Marcou "li e aceito os Termos de Uso e a Política de Privacidade". */
  aceite: boolean;
  /** Marcou que é o responsável legal do menor (ou tem a autorização dele). Só conta para aluno menor. */
  autorizacao: boolean;
};

/** `null` quando o cadastro pode seguir; senão o texto para mostrar à pessoa. */
export function validarAceite({ role, aceite, autorizacao }: EntradaDeAceite): string | null {
  if (!aceite) return "Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.";
  if (role === "aluno_menor" && !autorizacao) {
    return "Confirme que você é o responsável legal ou que tem a autorização dele para cadastrar um menor de 18 anos.";
  }
  return null;
}

/**
 * O que fica gravado nos metadados da conta (Supabase Auth) como prova do aceite: quando e qual versão dos documentos.
 * `agora` e `versao` entram por parâmetro para o teste não depender do relógio.
 */
export function metadadosDeAceite(
  agora: Date,
  role: string,
  versao: string = VERSAO_LEGAL,
): { termos_aceitos_em: string; termos_versao: string; autorizacao_responsavel?: true } {
  return {
    termos_aceitos_em: agora.toISOString(),
    termos_versao: versao,
    ...(role === "aluno_menor" ? { autorizacao_responsavel: true as const } : {}),
  };
}
