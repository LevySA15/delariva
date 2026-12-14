// Regras de senha e de e-mail usadas na recuperação ("esqueci minha senha") e na troca de senha do perfil.
// Ficam aqui, sem Supabase nem Next, para serem testadas direto.

/** Mesmo mínimo do cadastro e do Supabase. */
export const SENHA_MINIMA = 6;

/** `null` quando a senha serve; senão o texto para mostrar à pessoa. As pontas NÃO são aparadas (espaço pode fazer parte da senha). */
export function validarNovaSenha(senha: string, confirmacao: string): string | null {
  // Senha feita só de espaços não conta, mesmo que passe de 6 caracteres.
  if (senha.trim().length < SENHA_MINIMA) return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha !== confirmacao) return "As senhas não são iguais.";
  return null;
}

/** E-mail como o Supabase guarda: sem espaços nas pontas e em minúsculas. Qualquer coisa que não seja texto vira "". */
export function normalizarEmail(valor: unknown): string {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

const HOST_VALIDO = /^[a-z0-9.-]+(:\d{1,5})?$/i;

function primeiroValor(valor: string | null): string {
  // Atrás de proxy o cabeçalho pode vir como lista ("a, b"): vale o primeiro.
  return (valor ?? "").split(",")[0].trim();
}

/**
 * Endereço do próprio site (ex.: https://delarivasaj.vercel.app) a partir dos cabeçalhos da requisição, ou `null`
 * se não parecer um endereço web. Serve de `redirectTo` da reserva do e-mail; o Supabase ainda confere o resultado
 * contra a lista de endereços permitidos, então um cabeçalho forjado não leva a lugar nenhum.
 */
export function origemDoSite(origin: string | null, host: string | null, proto: string | null): string | null {
  if (origin) {
    try {
      const url = new URL(origin);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      // "null" ou texto solto: tenta pelo host.
    }
  }

  const hostLimpo = primeiroValor(host);
  if (!HOST_VALIDO.test(hostLimpo)) return null;

  const protocolo = primeiroValor(proto).toLowerCase() || "https";
  if (protocolo !== "https" && protocolo !== "http") return null;

  return `${protocolo}://${hostLimpo}`;
}

const MENSAGEM_LINK_VENCIDO = "Este link venceu ou já foi usado. Peça um novo.";
const MENSAGEM_LIMITE = "Muitas tentativas. Aguarde um minuto e tente de novo.";
const MENSAGEM_SESSAO = "Sua sessão expirou. Peça um novo link.";
const MENSAGEM_GENERICA = "Não foi possível agora. Tente novamente em instantes.";

/** Traduz o `code` de erro do Supabase Auth. Nunca devolve o texto cru (vem em inglês e pode revelar detalhes). */
export function mensagemDeErroDeSenha(codigo: string | undefined): string {
  switch (codigo) {
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_code_verifier":
      return MENSAGEM_LINK_VENCIDO;
    case "same_password":
      return "A nova senha precisa ser diferente da atual.";
    case "weak_password":
      return "Essa senha é fraca demais. Escolha outra.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return MENSAGEM_LIMITE;
    case "session_not_found":
    case "session_expired":
      return MENSAGEM_SESSAO;
    default:
      return MENSAGEM_GENERICA;
  }
}

export type LinkDeRecuperacao = { tipo: "token_hash"; valor: string } | { tipo: "codigo"; valor: string };

const TAMANHO_MAXIMO_DO_LINK = 512;

function textoDoLink(valor: unknown): string {
  return typeof valor === "string" && valor.length <= TAMANHO_MAXIMO_DO_LINK ? valor.trim() : "";
}

/**
 * Lê os parâmetros da URL do e-mail de recuperação. Aceita `token_hash` + `type=recovery` (o modelo de e-mail do
 * sistema) ou, como reserva, `code` (o link padrão do Supabase). Se veio `token_hash` com `type` diferente de
 * "recovery", o link é recusado em vez de cair no `code`: nada de outro tipo de link abre a troca de senha.
 */
export function interpretarLink(tokenHash: unknown, type: unknown, code: unknown): LinkDeRecuperacao | null {
  const hash = textoDoLink(tokenHash);
  if (hash) return type === "recovery" ? { tipo: "token_hash", valor: hash } : null;

  const codigo = textoDoLink(code);
  return codigo ? { tipo: "codigo", valor: codigo } : null;
}
