// Volta para onde a pessoa queria ir depois do login (ex.: o check-in do QR). O endereço de retorno vem da URL,
// então só caminhos internos passam: qualquer coisa que possa levar a outro site vira o padrão.

const TAMANHO_MAXIMO = 2048;
// Telas de autenticação: voltar para elas depois de entrar criaria um laço.
const TELAS_DE_AUTENTICACAO = /^\/(login|cadastro|confirme-email)(?=$|[/?#])/;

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
