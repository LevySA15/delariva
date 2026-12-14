// Volta para onde a pessoa queria ir depois do login (ex.: o check-in do QR). O endereço de retorno vem da URL,
// então só caminhos internos passam: qualquer coisa que possa levar a outro site vira o padrão.

const TAMANHO_MAXIMO = 2048;
// Telas de entrada, abertas a quem ainda não tem sessão. Voltar para elas depois de entrar criaria um laço.
const TELAS_PUBLICAS = ["login", "cadastro", "confirme-email", "esqueci-senha"];
const TELAS_DE_AUTENTICACAO = new RegExp(`^/(${TELAS_PUBLICAS.join("|")})(?=$|[/?#])`);
// Links que chegam por e-mail (ex.: /auth/confirmar).
const LINKS_DE_AUTENTICACAO = /^\/auth(?=$|[/?#])/;
// Documentos legais: qualquer pessoa lê, com ou sem login (e a Play Store precisa abrir a política sem entrar).
const PAGINAS_ABERTAS = /^\/(termos|privacidade)(?=$|[/?#])/;

export function caminhoInternoSeguro(valor: string | null | undefined, padrao = "/"): string {
  if (typeof valor !== "string" || valor.length === 0 || valor.length > TAMANHO_MAXIMO) return padrao;
  // Começa com "/" mas não com "//" (o navegador trataria como outro site); barra invertida também vira "/".
  if (!valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) return padrao;
  // Tab, quebra de linha etc. são ignorados pelo navegador: "/\t/evil.com" viraria "//evil.com".
  for (let i = 0; i < valor.length; i++) {
    const codigo = valor.charCodeAt(i);
    if (codigo < 0x20 || codigo === 0x7f) return padrao;
  }
  if (TELAS_DE_AUTENTICACAO.test(valor)) return padrao;
  return valor;
}

/** Endereço do login que lembra para onde voltar. Início, telas de login e caminhos suspeitos vão para "/login". */
export function urlDeLogin(pathname: string, search: string): string {
  const destino = caminhoInternoSeguro(pathname + search, "");
  if (destino === "" || destino === "/") return "/login";
  return `/login?next=${encodeURIComponent(destino)}`;
}

export type TipoDeRota = "publica" | "link-de-autenticacao" | "aberta" | "privada";

/**
 * Como o proxy trata o caminho. "publica": quem já tem sessão é mandado embora e quem não tem entra.
 * "link-de-autenticacao": nunca redireciona, nem logado nem deslogado (a pessoa vem de um e-mail e ainda vai clicar).
 * "aberta": Termos e Privacidade, também sem redirecionar nunca. "privada": exige sessão. `/redefinir-senha` é privada de propósito: só abre com a sessão criada pelo link do e-mail.
 */
export function tipoDeRota(pathname: string): TipoDeRota {
  if (LINKS_DE_AUTENTICACAO.test(pathname)) return "link-de-autenticacao";
  if (PAGINAS_ABERTAS.test(pathname)) return "aberta";
  if (TELAS_DE_AUTENTICACAO.test(pathname)) return "publica";
  return "privada";
}
