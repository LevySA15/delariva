import { describe, expect, it } from "vitest";
import {
  SITUACOES_CHECKIN,
  agruparPorTurma,
  textoDoContador,
  type PedidoPendente,
  lerResultado,
  lerSituacao,
  mensagemDaSituacao,
  mensagemDeErroDaDecisao,
  mensagemDeErroDoPedido,
  resumoDaDecisao,
} from "./matricula";

describe("lerSituacao", () => {
  it("aceita as situações que o banco devolve", () => {
    for (const s of SITUACOES_CHECKIN) expect(lerSituacao(s)).toBe(s);
  });

  it("qualquer outra coisa vira null (a tela não adivinha)", () => {
    for (const valor of [undefined, null, "", "MATRICULADO", "aceito", 3, {}, ["pendente"]]) {
      expect(lerSituacao(valor)).toBeNull();
    }
  });
});

describe("mensagemDaSituacao", () => {
  it("cada situação sem botão tem um texto próprio e nenhum vazio", () => {
    const textos = (["pendente", "recusado", "lista_espera", "turma_inativa", "nao_pode_pedir"] as const).map(mensagemDaSituacao);
    expect(new Set(textos).size).toBe(5);
    for (const t of textos) expect(t.length).toBeGreaterThan(10);
  });

  it("pedido pendente diz o que fazer depois", () => {
    expect(mensagemDaSituacao("pendente")).toContain("escaneie o QR de novo");
  });

  it("recusado manda falar com a academia, sem culpar ninguém", () => {
    expect(mensagemDaSituacao("recusado")).toBe("Seu pedido não foi aceito. Fale com a academia.");
  });
});

describe("mensagemDeErroDoPedido", () => {
  it("traduz os códigos que o banco levanta, mesmo dentro de um texto maior", () => {
    expect(mensagemDeErroDoPedido("pedido_recusado")).toContain("Fale com a academia");
    expect(mensagemDeErroDoPedido("ERROR: ja_matriculado")).toContain("já está matriculado");
    expect(mensagemDeErroDoPedido("na_lista_de_espera")).toContain("lista de espera");
    expect(mensagemDeErroDoPedido("turma_inativa")).toContain("não está mais ativa");
    expect(mensagemDeErroDoPedido("turma_inexistente")).toContain("Não encontramos");
    expect(mensagemDeErroDoPedido("perfil_nao_pode_pedir")).toContain("Só alunos");
    expect(mensagemDeErroDoPedido("not_authenticated")).toContain("sessão expirou");
  });

  it("erro desconhecido ou vazio vira a mensagem geral, sem vazar texto técnico", () => {
    for (const valor of [undefined, null, "", "connection reset", "42702: column reference is ambiguous"]) {
      expect(mensagemDeErroDoPedido(valor)).toBe("Não foi possível enviar o pedido agora. Tente novamente em instantes.");
    }
  });
});

describe("mensagemDeErroDaDecisao", () => {
  it("traduz os códigos da decisão", () => {
    expect(mensagemDeErroDaDecisao("pedido_ja_decidido")).toContain("já foi decidido");
    expect(mensagemDeErroDaDecisao("sem_permissao")).toContain("não pode decidir");
    expect(mensagemDeErroDaDecisao("pedido_inexistente")).toContain("não existe mais");
    expect(mensagemDeErroDaDecisao("not_authenticated")).toContain("sessão expirou");
  });

  it("desconhecido vira a mensagem geral", () => {
    expect(mensagemDeErroDaDecisao(undefined)).toBe("Não foi possível salvar a decisão. Tente novamente.");
    expect(mensagemDeErroDaDecisao("boom")).toBe("Não foi possível salvar a decisão. Tente novamente.");
  });
});

describe("lerResultado e resumoDaDecisao", () => {
  it("só aceita os três resultados da função", () => {
    expect(lerResultado("matriculado")).toBe("matriculado");
    expect(lerResultado("lista_espera")).toBe("lista_espera");
    expect(lerResultado("recusado")).toBe("recusado");
    expect(lerResultado("aceito")).toBeNull();
    expect(lerResultado(null)).toBeNull();
  });

  it("resume o que aconteceu com o nome da pessoa", () => {
    expect(resumoDaDecisao("matriculado", "Ana")).toBe("Ana foi matriculado(a).");
    expect(resumoDaDecisao("lista_espera", "Ana")).toBe("Turma cheia: Ana entrou na lista de espera.");
    expect(resumoDaDecisao("recusado", "Ana")).toBe("Pedido de Ana recusado.");
  });
});

const pedido = (id: string, turmaId: string, turmaNome: string, nome: string, criado: string): PedidoPendente => ({
  pedido_id: id,
  turma_id: turmaId,
  turma_nome: turmaNome,
  aluno_nome: nome,
  aluno_menor: false,
  created_at: criado,
});

describe("agruparPorTurma", () => {
  it("junta os pedidos da mesma turma, com as turmas em ordem alfabética", () => {
    const grupos = agruparPorTurma([
      pedido("1", "t2", "Infantil Tarde", "Bia", "2026-12-14T10:00:00Z"),
      pedido("2", "t1", "Adulto Noite", "Caio", "2026-12-14T11:00:00Z"),
      pedido("3", "t2", "Infantil Tarde", "Ana", "2026-12-14T12:00:00Z"),
    ]);
    expect(grupos.map((g) => g.turmaNome)).toEqual(["Adulto Noite", "Infantil Tarde"]);
    expect(grupos[1].pedidos.map((p) => p.aluno_nome)).toEqual(["Bia", "Ana"]);
  });

  it("mantém a ordem de chegada dentro da turma (quem pediu primeiro aparece primeiro)", () => {
    const grupos = agruparPorTurma([
      pedido("1", "t1", "Adulto", "Primeiro", "2026-12-14T10:00:00Z"),
      pedido("2", "t1", "Adulto", "Segundo", "2026-12-14T11:00:00Z"),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].pedidos.map((p) => p.aluno_nome)).toEqual(["Primeiro", "Segundo"]);
  });

  it("duas turmas com o mesmo nome continuam separadas (agrupa pelo id)", () => {
    const grupos = agruparPorTurma([
      pedido("1", "t1", "Adulto", "Ana", "2026-12-14T10:00:00Z"),
      pedido("2", "t9", "Adulto", "Bia", "2026-12-14T11:00:00Z"),
    ]);
    expect(grupos).toHaveLength(2);
  });

  it("sem pedidos, sem grupos", () => {
    expect(agruparPorTurma([])).toEqual([]);
  });
});

describe("textoDoContador", () => {
  it("singular e plural", () => {
    expect(textoDoContador(1)).toBe("1 pedido de matrícula");
    expect(textoDoContador(2)).toBe("2 pedidos de matrícula");
    expect(textoDoContador(12)).toBe("12 pedidos de matrícula");
  });
});
