import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Guarda da migration 0030: conta excluída continua em `profiles` (anonimizada, com `excluida_em`), então toda LISTA de
// pessoas para a equipe escolher/contar precisa filtrar `.is("excluida_em", null)`. As consultas falam com o Supabase e
// não rodam aqui; este teste lê o código e acusa se alguém criar/editar uma lista e esquecer o filtro.
// Não entram: leituras de UMA pessoa pelo id, e telas do PASSADO (presença/financeiro), que mostram "Conta excluída".
const RAIZ = process.cwd();

const LISTAS: { arquivo: string; funcao: string; o_que: string }[] = [
  { arquivo: "lib/queries/dashboard.ts", funcao: "getDonoStats", o_que: "total de alunos do painel" },
  { arquivo: "lib/queries/financeiro.ts", funcao: "listAlunosAtivos", o_que: "alunos para cobrança avulsa" },
  { arquivo: "lib/queries/graduacao.ts", funcao: "listTodosAlunos", o_que: "alunos para graduar" },
  { arquivo: "lib/queries/turmas.ts", funcao: "listAlunos", o_que: "alunos para matricular em turma" },
  { arquivo: "lib/queries/chat.ts", funcao: "listContatosDisponiveis", o_que: "contatos do chat do dono" },
  { arquivo: "lib/queries/search.ts", funcao: "searchGlobal", o_que: "busca global" },
  { arquivo: "lib/queries/primeiros-passos.ts", funcao: "getPrimeirosPassos", o_que: "contagem de professores do cartão Primeiros passos" },
  { arquivo: "lib/queries/configuracoes.ts", funcao: "listUsuarios", o_que: "Configurações > Usuários" },
  { arquivo: "lib/queries/configuracoes.ts", funcao: "listAlunosMenores", o_que: "menores para vincular" },
  { arquivo: "lib/queries/configuracoes.ts", funcao: "listResponsaveis", o_que: "responsáveis para vincular" },
  {
    arquivo: "app/(app)/configuracoes/notificacoes/actions.ts",
    funcao: "enviarNotificacaoPersonalizada",
    o_que: "destinatários por papel e 'todos'",
  },
];

/** Texto da função `nome`: do `export ... function nome` até o próximo `export` no começo de linha (ou o fim do arquivo). */
function corpoDa(codigo: string, nome: string): string {
  const inicio = codigo.search(new RegExp(`export (async )?function ${nome}\\b`));
  expect(inicio, `função ${nome} não encontrada`).toBeGreaterThanOrEqual(0);
  const resto = codigo.slice(inicio + 1);
  const proximo = resto.search(/\nexport /);
  return proximo < 0 ? resto : resto.slice(0, proximo);
}

const FILTRO = '.is("excluida_em", null)';

describe("listas de pessoas escondem contas excluídas (0030)", () => {
  for (const { arquivo, funcao, o_que } of LISTAS) {
    it(`${funcao} (${o_que}) filtra excluida_em`, () => {
      const codigo = readFileSync(join(RAIZ, arquivo), "utf8");
      expect(corpoDa(codigo, funcao)).toContain(FILTRO);
    });
  }

  it("as duas listas de destinatários por perfil (papel e todos) filtram", () => {
    const codigo = readFileSync(join(RAIZ, "app/(app)/configuracoes/notificacoes/actions.ts"), "utf8");
    const usos = codigo.split(FILTRO).length - 1;
    expect(usos).toBeGreaterThanOrEqual(2);
  });

  it("listUsuarios, listAlunosMenores e listResponsaveis filtram cada uma", () => {
    const codigo = readFileSync(join(RAIZ, "lib/queries/configuracoes.ts"), "utf8");
    expect(codigo.split(FILTRO).length - 1).toBeGreaterThanOrEqual(3);
  });

  it("o tipo de profiles conhece a coluna excluida_em", () => {
    const tipos = readFileSync(join(RAIZ, "lib/supabase/database.types.ts"), "utf8");
    expect(tipos).toMatch(/excluida_em: string \| null;/);
  });
});
