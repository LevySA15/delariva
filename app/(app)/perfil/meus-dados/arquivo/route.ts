import { createClient } from "@/lib/supabase/server";
import { buscarMeusDados } from "@/lib/queries/meus-dados";
import { montarExportacao, nomeDoArquivo } from "@/lib/meus-dados";

// Baixa o arquivo "Meus dados" (JSON) de quem está logado. Só serve a própria pessoa: tudo é buscado com a
// sessão dela (RLS) e filtrado pelo id dela; nunca existe um parâmetro que escolha de quem são os dados.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Faça login para baixar os seus dados.", {
      status: 401,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }

  try {
    const agora = new Date();
    const arquivo = montarExportacao(await buscarMeusDados(supabase, user.id), agora);

    return new Response(JSON.stringify(arquivo, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nomeDoArquivo(agora)}"`,
        // Dado pessoal: nada de guardar em cache do navegador, do aparelho ou de intermediários.
        "Cache-Control": "private, no-store",
      },
    });
  } catch (erro) {
    // Falhar inteiro é melhor que entregar um arquivo pela metade.
    console.error("meus-dados: falha ao gerar o arquivo", erro instanceof Error ? erro.message : erro);
    return new Response("Não foi possível gerar o arquivo agora. Tente de novo em alguns instantes.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  }
}
