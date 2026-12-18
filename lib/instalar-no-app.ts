// Quando mostrar, no Perfil, o passo a passo para instalar o sistema na tela de início do iPhone. Sem DOM nem React: a
// tela só lê o navegador e passa os valores para cá, para dar para testar.

export type SituacaoDaInstalacao =
  /** Safari no iPhone/iPad, ainda dentro do navegador: mostra "Compartilhar → Adicionar à Tela de Início". */
  | "instalar"
  /** iPhone/iPad em outro navegador (Chrome, Firefox...) ou dentro de outro aplicativo (Instagram, Facebook...). */
  | "abrir-no-safari"
  /** Não é iPhone/iPad, ou já foi aberto pelo ícone da tela de início. */
  | "nenhuma";

// Navegadores de terceiros e navegadores embutidos em aplicativos: o Safari é o único que tem o passo a passo abaixo.
const NAO_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\/|MicroMessenger/;

export function situacaoDaInstalacao(entrada: {
  userAgent: string;
  plataforma: string;
  pontosDeToque: number;
  instalado: boolean;
}): SituacaoDaInstalacao {
  const { userAgent, plataforma, pontosDeToque, instalado } = entrada;
  // iPadOS 13+ se apresenta como Mac; o que o entrega é a tela de toque.
  const ehIos = /iPhone|iPad|iPod/.test(userAgent) || (plataforma === "MacIntel" && pontosDeToque > 1);
  if (!ehIos || instalado) return "nenhuma";
  return NAO_SAFARI.test(userAgent) ? "abrir-no-safari" : "instalar";
}
