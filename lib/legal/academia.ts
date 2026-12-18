import type { Bloco } from "./tipos";

/**
 * Dados da academia que aparecem nos documentos legais. Só `nome` é certo; o resto são dados que o dono da academia
 * precisa informar (preencha aqui quando tiver). Enquanto estiverem vazios, os textos usam frases corretas sem eles
 * ("canais de contato oficiais", "foro do domicílio do usuário") em vez de inventar ou deixar "[preencher]".
 */
export type DadosDaAcademia = {
  nome: string;
  /** Razão social, se a academia for pessoa jurídica. */
  razaoSocial?: string;
  /** CNPJ no formato 00.000.000/0000-00. */
  cnpj?: string;
  /** E-mail que recebe pedidos sobre dados pessoais (e que vale também como contato do encarregado). */
  emailPrivacidade?: string;
  /** Cidade/UF do foro, ex.: "Salvador/BA". Sem ela vale o domicílio do usuário. */
  cidadeDoForo?: string;
};

// Informados pelo dono em 17/12/2026. A razão social NÃO foi informada: fica de fora até ele passar (o texto usa só o CNPJ).
export const ACADEMIA: DadosDaAcademia = {
  nome: "DELARIVA",
  cnpj: "33.364.329/0001-90",
  emailPrivacidade: "delarivasaj@gmail.com",
  cidadeDoForo: "Santo Antônio de Jesus/BA",
};

/** "A academia DELARIVA" ou "A academia DELARIVA (Razão Social Ltda., CNPJ 00.000.000/0000-00)". */
export function identificacaoDoControlador(academia: DadosDaAcademia): string {
  const detalhes = [academia.razaoSocial, academia.cnpj ? `CNPJ ${academia.cnpj}` : undefined].filter(
    (parte): parte is string => Boolean(parte),
  );
  return `A academia ${academia.nome}` + (detalhes.length > 0 ? ` (${detalhes.join(", ")})` : "");
}

export function blocoDeContato(academia: DadosDaAcademia): Bloco {
  return {
    tipo: "p",
    texto: academia.emailPrivacidade
      ? `Para qualquer pedido ou dúvida sobre os seus dados ou sobre estes documentos, escreva para ${academia.emailPrivacidade}.`
      : "Para qualquer pedido ou dúvida sobre os seus dados ou sobre estes documentos, fale com a academia pessoalmente ou pelos canais de contato oficiais dela.",
  };
}

export function blocoDoEncarregado(academia: DadosDaAcademia): Bloco {
  return {
    tipo: "p",
    texto: academia.emailPrivacidade
      ? "O encarregado pelo tratamento de dados pessoais (art. 41 da LGPD) atende por esse mesmo e-mail."
      : "O encarregado pelo tratamento de dados pessoais (art. 41 da LGPD) é indicado pela academia pelos canais de contato oficiais.",
  };
}

export function textoDoForo(academia: DadosDaAcademia): string {
  return academia.cidadeDoForo
    ? `Estes termos seguem a lei brasileira. Fica eleito o foro de ${academia.cidadeDoForo} para resolver conflitos, sem prejudicar o direito de quem é consumidor de ajuizar a ação no foro do seu domicílio.`
    : "Estes termos seguem a lei brasileira. Para resolver conflitos vale o foro previsto em lei, inclusive o do domicílio do usuário quando ele for consumidor.";
}
