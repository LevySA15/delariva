import { describe, expect, it } from "vitest";
import { executarExclusao, type PortasDaExclusao } from "./exclusao-fluxo";

type Chamada = string;

// Portas de mentira que anotam o que foi chamado, na ordem; cada teste muda só o que quer provar.
function portas(sobrescrever: Partial<PortasDaExclusao> = {}) {
  const chamadas: Chamada[] = [];
  const p: PortasDaExclusao = {
    consultarBloqueio: async () => (chamadas.push("bloqueio"), { falhou: false, codigo: null }),
    conferirSenha: async () => (chamadas.push("senha"), "ok"),
    listarFotos: async () => (chamadas.push("listar"), ["avatar.png", "cover.jpg"]),
    removerFotos: async (caminhos) => (chamadas.push(`remover:${caminhos.join(",")}`), true),
    excluirNoBanco: async () => (chamadas.push("banco"), { ok: true }),
    encerrarSessao: async () => void chamadas.push("sessao"),
    ...sobrescrever,
  };
  return { p, chamadas };
}

const ENTRADA = { confirmacao: "EXCLUIR", senhaAtual: "segredo" };

describe("executarExclusao", () => {
  it("no caminho feliz faz tudo na ordem e devolve null (sem erro)", async () => {
    const { p, chamadas } = portas();
    expect(await executarExclusao(p, "u1", ENTRADA)).toBeNull();
    expect(chamadas).toEqual(["bloqueio", "senha", "listar", "remover:u1/avatar.png,u1/cover.jpg", "banco", "sessao"]);
  });

  it("aceita a confirmação digitada como no celular ('excluir ')", async () => {
    const { p } = portas();
    expect(await executarExclusao(p, "u1", { ...ENTRADA, confirmacao: "excluir " })).toBeNull();
  });

  it("palavra errada: avisa e não chama NADA (nem consulta o banco)", async () => {
    const { p, chamadas } = portas();
    expect(await executarExclusao(p, "u1", { ...ENTRADA, confirmacao: "EXCLUI" })).toBe("Digite EXCLUIR para confirmar.");
    expect(chamadas).toEqual([]);
  });

  it("bloqueada: explica o motivo e para antes de pedir a senha ou mexer em fotos", async () => {
    const { p, chamadas } = portas({
      consultarBloqueio: async () => ({ falhou: false, codigo: "mensalidade_aberta" }),
    });
    const erro = await executarExclusao(p, "u1", ENTRADA);
    expect(erro).toMatch(/mensalidade em aberto/);
    expect(chamadas).toEqual([]);
  });

  it("código de bloqueio que o app não conhece também BLOQUEIA", async () => {
    const { p, chamadas } = portas({ consultarBloqueio: async () => ({ falhou: false, codigo: "motivo-novo" }) });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível liberar a exclusão agora. Fale com a academia.");
    expect(chamadas).toEqual([]);
  });

  it("não conseguiu consultar o banco (ex.: migration ainda não aplicada): erro genérico e nada mais", async () => {
    const { p, chamadas } = portas({ consultarBloqueio: async () => ({ falhou: true, codigo: null }) });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível agora. Tente novamente em instantes.");
    expect(chamadas).toEqual([]);
  });

  it("senha atual errada: avisa e NÃO apaga foto nenhuma", async () => {
    const { p, chamadas } = portas({ conferirSenha: async () => "incorreta" });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Senha atual incorreta.");
    expect(chamadas).not.toContain("listar");
    expect(chamadas.some((c) => c.startsWith("remover"))).toBe(false);
    expect(chamadas).not.toContain("banco");
  });

  it("falha ao conferir a senha por outro motivo: erro genérico, nada é apagado", async () => {
    const { p, chamadas } = portas({ conferirSenha: async () => "erro" });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível agora. Tente novamente em instantes.");
    expect(chamadas).toEqual(["bloqueio"]);
  });

  it("não conseguiu listar as fotos: para sem excluir a conta", async () => {
    const { p, chamadas } = portas({ listarFotos: async () => null });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível apagar suas fotos. Tente novamente.");
    expect(chamadas).not.toContain("banco");
    expect(chamadas).not.toContain("sessao");
  });

  it("não conseguiu remover as fotos: para sem excluir a conta", async () => {
    const { p, chamadas } = portas({ removerFotos: async () => false });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível apagar suas fotos. Tente novamente.");
    expect(chamadas).not.toContain("banco");
    expect(chamadas).not.toContain("sessao");
  });

  it("sem fotos na pasta, nem tenta remover e exclui a conta", async () => {
    const { p, chamadas } = portas({ listarFotos: async () => [] });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBeNull();
    expect(chamadas.some((c) => c.startsWith("remover"))).toBe(false);
    expect(chamadas).toContain("banco");
  });

  it("só remove arquivos da pasta da própria pessoa", async () => {
    const { p, chamadas } = portas({ listarFotos: async () => ["avatar.png", "../outra/foto.png", "a/b"] });
    await executarExclusao(p, "u1", ENTRADA);
    expect(chamadas).toContain("remover:u1/avatar.png");
  });

  it("o banco recusou na hora (mensalidade lançada no meio): mostra o motivo e NÃO encerra a sessão", async () => {
    const { p, chamadas } = portas({
      excluirNoBanco: async () => ({ ok: false, mensagem: "conta_nao_pode_ser_excluida:mensalidade_aberta" }),
    });
    expect(await executarExclusao(p, "u1", ENTRADA)).toMatch(/mensalidade em aberto/);
    expect(chamadas).not.toContain("sessao");
  });

  it("o banco falhou por outro motivo: erro genérico e a sessão continua", async () => {
    const { p, chamadas } = portas({ excluirNoBanco: async () => ({ ok: false, mensagem: "permission denied" }) });
    expect(await executarExclusao(p, "u1", ENTRADA)).toBe("Não foi possível agora. Tente novamente em instantes.");
    expect(chamadas).not.toContain("sessao");
  });
});
