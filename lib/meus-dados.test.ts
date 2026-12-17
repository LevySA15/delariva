import { describe, expect, it } from "vitest";
import {
  montarExportacao,
  nomeDoArquivo,
  paginar,
  resumoDoArquivo,
  TAMANHO_DA_PAGINA,
  type DadosBrutos,
} from "./meus-dados";

const AGORA = new Date("2026-12-16T15:30:00.000Z");

function brutos(extra: Partial<DadosBrutos> = {}): DadosBrutos {
  return {
    perfil: {
      id: "u-1",
      full_name: "Ana Souza",
      email: "ana@exemplo.com",
      phone: "75999990000",
      avatar_url: "https://x/avatar.png",
      role: "aluno",
      birth_date: "1995-03-02",
      faixa_categoria: "adulto",
      desconto_percentual: 10,
      dia_vencimento: 5,
      recebe_pagamento: false,
      bio: "Treino desde 2020",
      cover_url: null,
      instagram: "ana.bjj",
      cidade: "Salvador",
      data_entrada: "2020-02-01",
      excluida_em: null,
      created_at: "2026-09-06T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    },
    vinculos: [],
    matriculas: [],
    turmasQueLeciona: [],
    listaDeEspera: [],
    pedidosDeMatricula: [],
    presencas: [],
    graduacoes: [],
    avaliacoes: [],
    mensalidades: [],
    mensagensDeTurma: [],
    mensagensDiretas: [],
    avisosNoMural: [],
    aparelhos: [],
    pagamentosRecebidos: [],
    ...extra,
  };
}

describe("paginar", () => {
  it("junta as páginas até chegar numa página menor que o tamanho", async () => {
    const chamadas: Array<[number, number]> = [];
    const paginas = [[1, 2, 3], [4, 5, 6], [7]];
    const resultado = await paginar(async (de, ate) => {
      chamadas.push([de, ate]);
      return { data: paginas[chamadas.length - 1], error: null };
    }, 3);

    expect(resultado).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(chamadas).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
    ]);
  });

  it("pede uma página a mais quando o total é múltiplo exato do tamanho", async () => {
    const paginas = [[1, 2], [3, 4], []];
    let n = 0;
    const resultado = await paginar(async () => ({ data: paginas[n++], error: null }), 2);

    expect(resultado).toEqual([1, 2, 3, 4]);
    expect(n).toBe(3);
  });

  it("devolve lista vazia quando não há nada", async () => {
    expect(await paginar(async () => ({ data: [], error: null }), 1000)).toEqual([]);
  });

  it("trata data nulo como página vazia", async () => {
    expect(await paginar(async () => ({ data: null, error: null }), 1000)).toEqual([]);
  });

  it("falha com a mensagem do banco em vez de entregar um arquivo incompleto", async () => {
    let n = 0;
    await expect(
      paginar(async () => {
        n++;
        return n === 1 ? { data: [1, 2], error: null } : { data: null, error: { message: "permission denied" } };
      }, 2),
    ).rejects.toThrow("permission denied");
  });

  it("usa páginas de 1000 por padrão (o limite do PostgREST)", () => {
    expect(TAMANHO_DA_PAGINA).toBe(1000);
  });
});

describe("nomeDoArquivo", () => {
  it("usa a data de Brasília, não a de UTC", () => {
    // 01:30 UTC de 17/12 ainda é 22:30 de 16/12 em Brasília.
    expect(nomeDoArquivo(new Date("2026-12-17T01:30:00.000Z"))).toBe("delariva-meus-dados-2026-12-16.json");
  });
});

describe("montarExportacao", () => {
  it("identifica quando e de quem é o arquivo", () => {
    const arquivo = montarExportacao(brutos(), AGORA);

    expect(arquivo.sobre.sistema).toBe("DELARIVA SAJ");
    expect(arquivo.sobre.formato).toBe(1);
    expect(arquivo.sobre.gerado_em).toBe("2026-12-16T15:30:00.000Z");
    expect(arquivo.sobre.conta).toEqual({ id: "u-1", email: "ana@exemplo.com" });
  });

  it("diz o que o arquivo não inclui", () => {
    const { nao_inclui } = montarExportacao(brutos(), AGORA).sobre;

    const texto = nao_inclui.join(" ");

    expect(texto).toMatch(/outras pessoas/i);
    expect(texto).toMatch(/avalia/i);
    expect(texto).toMatch(/dependente/i);
    // Limites reais do que o sistema deixa a própria pessoa ler (RLS): precisam estar escritos no arquivo.
    expect(texto).toMatch(/notifica/i);
    expect(texto).toMatch(/turmas em que você não/i);
  });

  it("traz o perfil com chaves em português, inclusive os dados que só a academia vê", () => {
    const { perfil } = montarExportacao(brutos(), AGORA);

    expect(perfil).toEqual({
      nome: "Ana Souza",
      email: "ana@exemplo.com",
      telefone: "75999990000",
      data_de_nascimento: "1995-03-02",
      tipo_de_conta: "Aluno",
      categoria_de_faixa: "adulto",
      bio: "Treino desde 2020",
      instagram: "ana.bjj",
      cidade: "Salvador",
      data_de_entrada: "2020-02-01",
      foto: "https://x/avatar.png",
      capa: null,
      desconto_percentual: 10,
      dia_de_vencimento: 5,
      recebe_pagamento: false,
      criado_em: "2026-09-06T10:00:00.000Z",
      atualizado_em: "2026-12-01T10:00:00.000Z",
    });
  });

  it("não deixa nenhum id de outra pessoa ou de tabela vazar nas listas", () => {
    const arquivo = montarExportacao(
      brutos({
        presencas: [{ data: "2026-12-01", turma: "Adulto noite", presente: true, registradaEm: "2026-12-01T22:00:00.000Z" }],
        vinculos: [{ relacao: "responsável", nome: "Carlos Souza", desde: "2026-09-06T10:00:00.000Z" }],
      }),
      AGORA,
    );

    const texto = JSON.stringify(arquivo);
    expect(texto).not.toMatch(/aula_id|turma_id|aluno_id|professor_id|responsavel_id|registrado_por/);
  });

  it("ordena presenças, graduações e mensalidades do mais antigo para o mais novo", () => {
    const arquivo = montarExportacao(
      brutos({
        presencas: [
          { data: "2026-12-03", turma: "A", presente: true, registradaEm: "t3" },
          { data: "2026-12-01", turma: "A", presente: false, registradaEm: "t1" },
          { data: "2026-12-02", turma: "A", presente: true, registradaEm: "t2" },
        ],
        graduacoes: [
          { data: "2025-06-01", categoria: "adulto", faixa: "azul", grau: 1, observacao: null },
          { data: "2024-01-10", categoria: "adulto", faixa: "branca", grau: 4, observacao: "ok" },
        ],
        mensalidades: [
          { referencia: "2026-11-01", tipo: "mensalidade", descricao: null, valor: 150, situacao: "pago", vencimento: "2026-11-05", pagoEm: "2026-11-04", formaDePagamento: "pix" },
          { referencia: "2026-10-01", tipo: "mensalidade", descricao: null, valor: 150, situacao: "pago", vencimento: "2026-10-05", pagoEm: "2026-10-05", formaDePagamento: "pix" },
        ],
      }),
      AGORA,
    );

    expect(arquivo.presencas.map((p) => p.data)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(arquivo.graduacoes.map((g) => g.faixa)).toEqual(["branca", "azul"]);
    expect(arquivo.mensalidades.map((m) => m.referencia)).toEqual(["2026-10-01", "2026-11-01"]);
  });

  it("mantém a presença cuja aula o sistema não deixa mais ler, com data nula, antes das demais", () => {
    const arquivo = montarExportacao(
      brutos({
        presencas: [
          { data: "2026-12-01", turma: "A", presente: true, registradaEm: "t1" },
          { data: null, turma: "(turma removida)", presente: true, registradaEm: "t0" },
        ],
      }),
      AGORA,
    );

    expect(arquivo.presencas.map((p) => p.data)).toEqual([null, "2026-12-01"]);
  });

  it("agrupa as mensagens escritas pela pessoa por origem", () => {
    const arquivo = montarExportacao(
      brutos({
        mensagensDeTurma: [{ turma: "Adulto noite", mensagem: "Bom treino!", em: "2026-12-02T20:00:00.000Z" }],
        mensagensDiretas: [{ mensagem: "Oi, professor", em: "2026-12-03T12:00:00.000Z" }],
        avisosNoMural: [{ titulo: "Feriado", mensagem: "Sem aula", em: "2026-12-04T12:00:00.000Z" }],
      }),
      AGORA,
    );

    expect(arquivo.mensagens_escritas.turma).toEqual([
      { turma: "Adulto noite", mensagem: "Bom treino!", em: "2026-12-02T20:00:00.000Z" },
    ]);
    expect(arquivo.mensagens_escritas.diretas).toEqual([{ mensagem: "Oi, professor", em: "2026-12-03T12:00:00.000Z" }]);
    expect(arquivo.mensagens_escritas.mural).toEqual([
      { titulo: "Feriado", mensagem: "Sem aula", em: "2026-12-04T12:00:00.000Z" },
    ]);
  });

  it("traz avaliações com seus critérios e aparelhos só com plataforma e data", () => {
    const arquivo = montarExportacao(
      brutos({
        avaliacoes: [
          { data: "2026-11-20", notaGeral: 8, comentario: "Evoluiu", criterios: [{ criterio: "tecnica", nota: 9 }] },
        ],
        aparelhos: [{ plataforma: "android", desde: "2026-10-01T10:00:00.000Z" }],
      }),
      AGORA,
    );

    expect(arquivo.avaliacoes).toEqual([
      { data: "2026-11-20", nota_geral: 8, comentario: "Evoluiu", criterios: [{ criterio: "tecnica", nota: 9 }] },
    ]);
    expect(arquivo.aparelhos_com_notificacao).toEqual([{ plataforma: "android", desde: "2026-10-01T10:00:00.000Z" }]);
  });

  it("não tem seção de notificações: só o dono consegue ler esse histórico, então o arquivo não finge ter", () => {
    const arquivo = montarExportacao(brutos(), AGORA);

    expect(Object.keys(arquivo)).not.toContain("notificacoes_recebidas");
  });

  it("mantém todas as chaves mesmo sem dados, com listas vazias", () => {
    const arquivo = montarExportacao(brutos(), AGORA);

    for (const chave of [
      "vinculos_familiares",
      "turmas",
      "turmas_que_leciona",
      "lista_de_espera",
      "pedidos_de_matricula",
      "presencas",
      "graduacoes",
      "avaliacoes",
      "mensalidades",
      "aparelhos_com_notificacao",
      "pagamentos_recebidos",
    ] as const) {
      expect(arquivo[chave], chave).toEqual([]);
    }
    expect(arquivo.mensagens_escritas).toEqual({ turma: [], diretas: [], mural: [] });
  });
});

describe("resumoDoArquivo", () => {
  it("lista só os grupos que têm registros, com a contagem", () => {
    const arquivo = montarExportacao(
      brutos({
        presencas: [
          { data: "2026-12-01", turma: "A", presente: true, registradaEm: "t1" },
          { data: "2026-12-02", turma: "A", presente: true, registradaEm: "t2" },
        ],
        mensagensDeTurma: [{ turma: "A", mensagem: "oi", em: "t" }],
        mensagensDiretas: [
          { mensagem: "a", em: "t" },
          { mensagem: "b", em: "t" },
        ],
      }),
      AGORA,
    );

    expect(resumoDoArquivo(arquivo)).toEqual([
      { grupo: "presencas", rotulo: "Presenças", quantidade: 2 },
      { grupo: "mensagens", rotulo: "Mensagens que você escreveu", quantidade: 3 },
    ]);
  });

  it("devolve lista vazia quando só existe o perfil", () => {
    expect(resumoDoArquivo(montarExportacao(brutos(), AGORA))).toEqual([]);
  });
});
