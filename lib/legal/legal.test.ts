import { describe, expect, it } from "vitest";
import {
  ACADEMIA,
  blocoDeContato,
  blocoDoEncarregado,
  identificacaoDoControlador,
  textoDoForo,
  type DadosDaAcademia,
} from "./academia";
import { paginaDeExclusao } from "./exclusao";
import { politicaDePrivacidade } from "./privacidade";
import { termosDeUso } from "./termos";
import type { Bloco, Documento } from "./tipos";
import { dataDaVersao, VERSAO_LEGAL } from "./versao";

const COMPLETA: DadosDaAcademia = {
  nome: "DELARIVA",
  razaoSocial: "Academia Delariva Ltda.",
  cnpj: "00.000.000/0001-00",
  emailPrivacidade: "privacidade@exemplo.com.br",
  cidadeDoForo: "Cidade Exemplo/UF",
};

// Dados que o dono ainda não informou: os textos precisam continuar corretos sem eles.
const VAZIA: typeof COMPLETA = { nome: "DELARIVA" };

function textoDoBloco(bloco: Bloco): string {
  if (bloco.tipo === "p") return bloco.texto;
  if (bloco.tipo === "lista") return bloco.itens.join("\n");
  return [...bloco.colunas, ...bloco.linhas.flat()].join("\n");
}

function textoCompleto(doc: Documento): string {
  return [doc.titulo, doc.resumo, ...doc.secoes.flatMap((s) => [s.titulo, ...s.blocos.map(textoDoBloco)])].join("\n");
}

const DOCUMENTOS: [string, (a?: DadosDaAcademia) => Documento][] = [
  ["termos de uso", termosDeUso],
  ["política de privacidade", politicaDePrivacidade],
  ["página de exclusão de conta", paginaDeExclusao],
];

describe("versão", () => {
  it("é uma data ISO e vira texto em português, sem zero à esquerda", () => {
    expect(VERSAO_LEGAL).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dataDaVersao("2026-12-14")).toBe("14 de dezembro de 2026");
    expect(dataDaVersao("2027-03-01")).toBe("1 de março de 2027");
  });
});

describe.each(DOCUMENTOS)("%s", (_nome, montar) => {
  for (const [rotulo, academia] of [
    ["com os dados padrão da academia", ACADEMIA],
    ["com todos os dados informados", COMPLETA],
  ] as const) {
    describe(rotulo, () => {
      const doc = montar(academia);

      it("tem título, resumo e seções com ids únicos e conteúdo", () => {
        expect(doc.titulo.length).toBeGreaterThan(5);
        expect(doc.resumo.length).toBeGreaterThan(20);
        const ids = doc.secoes.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const secao of doc.secoes) {
          expect(secao.id).toMatch(/^[a-z0-9-]+$/);
          expect(secao.titulo.trim()).not.toBe("");
          expect(secao.blocos.length).toBeGreaterThan(0);
          for (const bloco of secao.blocos) {
            expect(textoDoBloco(bloco).trim()).not.toBe("");
            if (bloco.tipo === "tabela") {
              expect(bloco.linhas.length).toBeGreaterThan(0);
              for (const linha of bloco.linhas) expect(linha).toHaveLength(bloco.colunas.length);
            }
          }
        }
      });

      it("não sai com marcador de preenchimento nem valor vazio vazado", () => {
        const texto = textoCompleto(doc);
        // Marcadores em maiúsculas são sensíveis à caixa ("Todos" é palavra normal); o resto ignora a caixa.
        expect(texto).not.toMatch(/[\[\]{}]|\bTODO\b|\bXXX\b/);
        expect(texto).not.toMatch(/preencher|lorem|\bundefined\b|\bnull\b/i);
      });
    });
  }
});

describe("termos de uso", () => {
  it("cobre as seções essenciais", () => {
    const ids = termosDeUso().secoes.map((s) => s.id);
    for (const esperado of [
      "sobre",
      "quem-pode-usar",
      "conta",
      "regras",
      "conteudo",
      "mensalidades",
      "notificacoes",
      "disponibilidade",
      "responsabilidade",
      "encerramento",
      "privacidade",
      "mudancas",
      "lei-e-foro",
      "contato",
    ]) {
      expect(ids).toContain(esperado);
    }
  });

  it("exige autorização do responsável para menores e diz que o pagamento é fora do sistema", () => {
    const texto = textoCompleto(termosDeUso());
    expect(texto).toMatch(/menores de 18 anos/i);
    expect(texto).toMatch(/responsável legal/i);
    expect(texto).toMatch(/fora do sistema/i);
  });
});

describe("política de privacidade", () => {
  const doc = politicaDePrivacidade();
  const texto = textoCompleto(doc);

  it("cobre o que a LGPD pede para informar ao titular", () => {
    const ids = doc.secoes.map((s) => s.id);
    for (const esperado of [
      "quem-somos",
      "dados-coletados",
      "finalidades",
      "compartilhamento",
      "transferencia-internacional",
      "fotos-publicas",
      "criancas-e-adolescentes",
      "retencao",
      "direitos",
      "seguranca",
      "cookies",
      "mudancas",
      "contato",
    ]) {
      expect(ids).toContain(esperado);
    }
  });

  it("nomeia quem opera o sistema e onde os dados ficam", () => {
    for (const nome of ["Supabase", "Vercel", "Firebase", "Gmail"]) expect(texto).toContain(nome);
    expect(texto).toMatch(/Estados Unidos/);
  });

  it("avisa que as fotos de perfil ficam em endereço público (é o que o sistema faz hoje)", () => {
    expect(texto).toMatch(/endereço público/i);
  });

  it("explica direitos, prazo e a ANPD", () => {
    expect(texto).toMatch(/art\. 18/);
    expect(texto).toMatch(/15 dias/);
    expect(texto).toMatch(/ANPD/);
  });

  it("diz o que NÃO coleta e que não há rastreamento", () => {
    expect(texto).toMatch(/Não pedimos CPF/);
    expect(texto).toMatch(/cookies essenciais/i);
  });
});

describe("página de exclusão de conta", () => {
  const doc = paginaDeExclusao();
  const texto = textoCompleto(doc);

  it("é o documento 'excluir-conta' e tem os cinco blocos prometidos", () => {
    expect(doc.slug).toBe("excluir-conta");
    expect(doc.titulo).toBe("Excluir minha conta");
    expect(doc.secoes.map((s) => s.id)).toEqual(["como-pedir", "o-que-apagamos", "o-que-mantemos", "quando-nao-da", "contato"]);
  });

  it("ensina o caminho dentro do app, com a palavra de confirmação", () => {
    expect(texto).toMatch(/Perfil/);
    expect(texto).toContain("Apagar minha conta");
    expect(texto).toContain("EXCLUIR");
    expect(texto).toMatch(/senha atual/i);
  });

  it("diz o que fica (financeiro e chamada) e que não identifica a pessoa", () => {
    expect(texto).toMatch(/mensalidades/i);
    expect(texto).toMatch(/prazo legal/i);
    expect(texto).toMatch(/lista de presença/i);
  });

  it("explica os três casos em que a exclusão pelo app é bloqueada", () => {
    expect(texto).toMatch(/professor/i);
    expect(texto).toMatch(/aluno menor/i);
    expect(texto).toMatch(/mensalidade em aberto/i);
  });

  it("a política de privacidade aponta para a exclusão pelo app em vez de mandar só ao contato", () => {
    const politica = textoCompleto(politicaDePrivacidade());
    expect(politica).toContain("Apagar minha conta");
    expect(politica).toContain("/excluir-conta");
    expect(politica).not.toMatch(/ou para pedir a exclusão da conta, fale com a academia/);
  });

  it("explica o prazo de 30 dias para recuperar, o que sai na hora e o que só no fim", () => {
    expect(texto).toContain("30 dias");
    expect(texto).toContain("Recuperar minha conta");
    expect(texto).toMatch(/Na hora em que você apaga a conta/);
    expect(texto).toMatch(/apaga para sempre/);
  });

  it("a política diz que a conta apagada fica guardada por 30 dias antes de ser apagada de vez", () => {
    const politica = textoCompleto(politicaDePrivacidade());
    expect(politica).toMatch(/fica guardada por 30 dias/);
    expect(politica).toMatch(/apagada para sempre/);
  });

  it("a versão dos documentos foi atualizada junto com o texto", () => {
    expect(VERSAO_LEGAL >= "2026-12-18").toBe(true);
  });
});

describe("dados da academia", () => {
  it("usa os dados que o dono informou e não inventa a razão social, que ele não passou", () => {
    expect(ACADEMIA.nome).toBe("DELARIVA");
    expect(ACADEMIA.cnpj).toBe("33.364.329/0001-90");
    expect(ACADEMIA.emailPrivacidade).toBe("delarivasaj@gmail.com");
    expect(ACADEMIA.cidadeDoForo).toBe("Santo Antônio de Jesus/BA");
    expect(ACADEMIA.razaoSocial).toBeUndefined();
  });

  it("identificação mostra razão social e CNPJ só quando existem", () => {
    expect(identificacaoDoControlador({ nome: "DELARIVA" })).toBe("A academia DELARIVA");
    expect(identificacaoDoControlador(ACADEMIA)).toBe("A academia DELARIVA (CNPJ 33.364.329/0001-90)");
    expect(identificacaoDoControlador(COMPLETA)).toBe(
      "A academia DELARIVA (Academia Delariva Ltda., CNPJ 00.000.000/0001-00)",
    );
    expect(identificacaoDoControlador({ nome: "DELARIVA", cnpj: "00.000.000/0001-00" })).toBe(
      "A academia DELARIVA (CNPJ 00.000.000/0001-00)",
    );
  });

  it("contato sem e-mail aponta para os canais oficiais; com e-mail usa o e-mail", () => {
    const sem = textoDoBloco(blocoDeContato(VAZIA));
    expect(sem).toMatch(/canais de contato oficiais/);
    expect(sem).not.toContain("@");
    const com = textoDoBloco(blocoDeContato(COMPLETA));
    expect(com).toContain("privacidade@exemplo.com.br");
    expect(textoDoBloco(blocoDoEncarregado(COMPLETA))).toContain("mesmo e-mail");
    expect(textoDoBloco(blocoDoEncarregado(VAZIA))).toMatch(/indicado pela academia/);
  });

  it("foro: sem cidade vale o domicílio do usuário; com cidade cita a cidade e preserva o consumidor", () => {
    expect(textoDoForo(VAZIA)).toMatch(/domicílio/);
    const com = textoDoForo(COMPLETA);
    expect(com).toContain("Cidade Exemplo/UF");
    expect(com).toMatch(/domicílio/);
  });
});
