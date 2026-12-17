/**
 * Versão dos Termos de Uso e da Política de Privacidade (a data da última mudança). Aparece no topo das páginas e é
 * gravada no aceite do cadastro. Mudou o texto de forma relevante? Troque a data aqui.
 */
export const VERSAO_LEGAL = "2026-12-17";

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-12-14" → "14 de dezembro de 2026". Sem `Date`, para não depender de fuso horário. */
export function dataDaVersao(versao: string = VERSAO_LEGAL): string {
  const [ano, mes, dia] = versao.split("-").map(Number);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}
