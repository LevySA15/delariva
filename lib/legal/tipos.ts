// Os documentos legais são dados (seções e blocos), não JSX: assim dá para testar o conteúdo e renderizar
// os dois da mesma forma. Texto simples; sem HTML.

export type Bloco =
  | { tipo: "p"; texto: string }
  | { tipo: "lista"; itens: string[] }
  | { tipo: "tabela"; colunas: string[]; linhas: string[][] };

export type Secao = { id: string; titulo: string; blocos: Bloco[] };

export type Documento = {
  slug: "termos" | "privacidade" | "excluir-conta";
  titulo: string;
  resumo: string;
  secoes: Secao[];
};
