// A ordem das operações de apagar a conta, sem Supabase nem Next: a server action só liga cada "porta" ao Supabase.
// A ordem importa: nada é apagado antes de a conta estar liberada e a senha conferida, e o banco só é chamado
// depois que as fotos saíram do storage (se o banco falhasse depois, a pessoa teria que refazer só o que faltou).
// As fotos são a única coisa que não volta ao recuperar a conta: os arquivos do storage não dá para guardar 30 dias
// sem uma rotina de apagar arquivo; todo o resto fica no banco e volta.
import { caminhosDasFotos, confirmacaoValida, interpretarMotivo, mensagemDeBloqueio, motivoDoErro, PALAVRA_DE_CONFIRMACAO } from "./exclusao";
import { mensagemDeErroDeSenha } from "./senha";

export type PortasDaExclusao = {
  /** `motivo_bloqueio_exclusao()`: `falhou` quando a chamada deu erro (ex.: migration ainda não aplicada). */
  consultarBloqueio(): Promise<{ falhou: boolean; codigo: unknown }>;
  /** Confere a senha atual da pessoa. */
  conferirSenha(senha: string): Promise<"ok" | "incorreta" | "erro">;
  /** Nomes dos arquivos na pasta da pessoa no bucket `avatars`; `null` se não conseguiu listar. */
  listarFotos(): Promise<string[] | null>;
  /** Remove os caminhos do bucket; `false` se falhou. */
  removerFotos(caminhos: string[]): Promise<boolean>;
  /** `excluir_minha_conta()`. Na falha, `mensagem` é o texto do erro do banco. */
  excluirNoBanco(): Promise<{ ok: true } | { ok: false; mensagem: string | undefined }>;
};

const MENSAGEM_GENERICA = mensagemDeErroDeSenha(undefined);
const MENSAGEM_FOTOS = "Não foi possível apagar suas fotos. Tente novamente.";

/** `null` quando a conta foi apagada (recuperável por 30 dias); senão o texto de erro para mostrar à pessoa. */
export async function executarExclusao(
  portas: PortasDaExclusao,
  userId: string,
  entrada: { confirmacao: unknown; senhaAtual: string },
): Promise<string | null> {
  if (!confirmacaoValida(entrada.confirmacao)) return `Digite ${PALAVRA_DE_CONFIRMACAO} para confirmar.`;

  const bloqueio = await portas.consultarBloqueio();
  if (bloqueio.falhou) return MENSAGEM_GENERICA;
  const motivo = interpretarMotivo(bloqueio.codigo);
  if (motivo) return mensagemDeBloqueio(motivo);

  const senha = await portas.conferirSenha(entrada.senhaAtual);
  if (senha === "incorreta") return "Senha atual incorreta.";
  if (senha === "erro") return MENSAGEM_GENERICA;

  const nomes = await portas.listarFotos();
  if (nomes === null) return MENSAGEM_FOTOS;
  const caminhos = caminhosDasFotos(userId, nomes);
  if (caminhos.length > 0 && !(await portas.removerFotos(caminhos))) return MENSAGEM_FOTOS;

  const resultado = await portas.excluirNoBanco();
  if (!resultado.ok) {
    const recusa = motivoDoErro(resultado.mensagem);
    return recusa ? mensagemDeBloqueio(recusa) : MENSAGEM_GENERICA;
  }

  // A sessão NÃO é encerrada: desde a 0031 a conta fica 30 dias recuperável, e a pessoa precisa continuar logada para
  // ver o aviso e poder recuperar (a tela /conta-apagada).
  return null;
}
