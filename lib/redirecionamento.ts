// Volta para onde a pessoa queria ir depois do login (ex.: o check-in do QR). O endereço de retorno vem da URL,
// então só caminhos internos passam: qualquer coisa que possa levar a outro site vira o padrão.

const TAMANHO_MAXIMO = 2048;
// Telas de entrada, abertas a quem ainda não tem sessão. Voltar para elas depois de entrar criaria um laço.
const TELAS_PUBLICAS = ["login", "cadastro", "confirme-email", "esqueci-senha"];
const TELAS_DE_AUTENTICACAO = new RegExp(`^/(${TELAS_PUBLICAS.join("|")})(?=$|[/?#])`);
// Links que chegam por e-mail (ex.: /auth/confirmar).
const LINKS_DE_AUTENTICACAO = /^\/auth(?=$|[/?#])/;
// Documentos legais, a página de exclusão de conta e a de baixar o app: qualquer pessoa abre, com ou sem login (a Play
// Store precisa abrir a política e o link de exclusão sem entrar; o aluno baixa o app antes de ter conta).
const PAGINAS_ABERTAS = /^\/(termos|privacidade|excluir-conta|baixar-app)(?=$|[/?#])/;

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

/**
 * Para onde voltar depois de entrar, ou "" quando não há destino útil. Aceita qualquer valor porque vem da URL
 * (pode faltar, repetir ou não ser texto). Início e telas de entrada não contam: voltar para elas não leva a lugar nenhum.
 */
export function destinoDeRetorno(valor: unknown): string {
  if (typeof valor !== "string") return "";
  const destino = caminhoInternoSeguro(valor, "");
  return destino === "/" ? "" : destino;
}

/**
 * Anexa o destino de retorno (`next`) a um caminho interno, para ele atravessar as telas de entrada
 * (login → cadastro → confirme o e-mail → login) sem se perder. Sem destino útil, devolve o caminho como está.
 */
export function comDestino(caminho: string, next: unknown): string {
  const destino = destinoDeRetorno(next);
  if (destino === "") return caminho;
  return `${caminho}${caminho.includes("?") ? "&" : "?"}next=${encodeURIComponent(destino)}`;
}

/**
 * Endereço para onde o link do e-mail de confirmação leva: o login já com o destino de retorno. Sem destino útil
 * ou sem saber o endereço do site, devolve `undefined` e o link continua o padrão do projeto (o Supabase também recai
 * no padrão se não aceitar o endereço).
 */
export function enderecoDeConfirmacao(origem: string | null, next: unknown): string | undefined {
  if (!origem || destinoDeRetorno(next) === "") return undefined;
  return `${origem}${comDestino("/login", next)}`;
}

export type TipoDeRota = "publica" | "link-de-autenticacao" | "aberta" | "privada";

/**
 * Como o proxy trata o caminho. "publica": quem já tem sessão é mandado embora e quem não tem entra.
 * "link-de-autenticacao": nunca redireciona, nem logado nem deslogado (a pessoa vem de um e-mail e ainda vai clicar).
 * "aberta": Termos, Privacidade, Excluir conta e Baixar o app, também sem redirecionar nunca. "privada": exige sessão. `/redefinir-senha` é privada de propósito: só abre com a sessão criada pelo link do e-mail.
 */
export function tipoDeRota(pathname: string): TipoDeRota {
  if (LINKS_DE_AUTENTICACAO.test(pathname)) return "link-de-autenticacao";
  if (PAGINAS_ABERTAS.test(pathname)) return "aberta";
  if (TELAS_DE_AUTENTICACAO.test(pathname)) return "publica";
  return "privada";
}
