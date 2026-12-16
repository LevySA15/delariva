import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { paginar, type DadosBrutos } from "@/lib/meus-dados";

type DB = SupabaseClient<Database>;

/**
 * Busca, com a sessão da PRÓPRIA pessoa, tudo o que alimenta o arquivo "Meus dados".
 *
 * Duas travas ao mesmo tempo: o RLS do banco (só devolve o que a pessoa pode ler) e o filtro explícito pelo id
 * dela em cada consulta (o RLS deixa ler, por exemplo, o chat inteiro da turma; aqui só entra o que ELA escreveu).
 * Cada lista é paginada até o fim: nada é cortado em silêncio. Qualquer erro derruba a exportação inteira.
 *
 * Nunca se seleciona `push_tokens.token`: o código do aparelho não faz parte do arquivo.
 */
export async function buscarMeusDados(supabase: DB, userId: string): Promise<DadosBrutos> {
  const [
    perfil,
    comoAluno,
    comoResponsavel,
    matriculas,
    lecionadas,
    espera,
    pedidos,
    presencas,
    graduacoes,
    avaliacoes,
    mensalidades,
    mensagensDeTurma,
    mensagensDiretas,
    mural,
    aparelhos,
    pagamentos,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),

    paginar((de, ate) =>
      supabase
        .from("responsaveis_alunos")
        .select("id, created_at, responsavel:profiles!responsaveis_alunos_responsavel_id_fkey(full_name)")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),
    paginar((de, ate) =>
      supabase
        .from("responsaveis_alunos")
        .select("id, created_at, aluno:profiles!responsaveis_alunos_aluno_id_fkey(full_name)")
        .eq("responsavel_id", userId)
        .order("id")
        .range(de, ate),
    ),

    paginar((de, ate) =>
      supabase
        .from("matriculas")
        .select("id, ativo, data_matricula, turmas(nome)")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),
    // turma_professores não tem coluna id (a chave é turma + professor): ordena pela turma.
    paginar((de, ate) =>
      supabase
        .from("turma_professores")
        .select("turma_id, turmas(nome)")
        .eq("professor_id", userId)
        .order("turma_id")
        .range(de, ate),
    ),
    paginar((de, ate) =>
      supabase.from("lista_espera").select("id, created_at, turmas(nome)").eq("aluno_id", userId).order("id").range(de, ate),
    ),
    paginar((de, ate) =>
      supabase
        .from("pedidos_matricula")
        .select("id, status, created_at, decidido_em, turmas(nome)")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),

    paginar((de, ate) =>
      supabase
        .from("presencas")
        .select("id, presente, created_at, aulas(data, turmas(nome))")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),
    paginar((de, ate) =>
      supabase
        .from("graduacoes")
        .select("id, data, faixa_categoria, faixa, grau, observacao")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),
    // Só as avaliações em que a pessoa é a avaliada; as que um professor escreveu sobre alunos não entram.
    paginar((de, ate) =>
      supabase
        .from("avaliacoes")
        .select("id, data, nota_geral, comentario, avaliacao_criterios(criterio, nota)")
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),
    paginar((de, ate) =>
      supabase
        .from("mensalidades")
        .select(
          "id, mes_referencia, tipo, descricao, valor, status, data_vencimento, data_pagamento, forma_pagamento",
        )
        .eq("aluno_id", userId)
        .order("id")
        .range(de, ate),
    ),

    paginar((de, ate) =>
      supabase
        .from("chat_turma_mensagens")
        .select("id, mensagem, created_at, turmas(nome)")
        .eq("autor_id", userId)
        .order("id")
        .range(de, ate),
    ),
    paginar((de, ate) =>
      supabase.from("mensagens_diretas").select("id, mensagem, created_at").eq("autor_id", userId).order("id").range(de, ate),
    ),
    paginar((de, ate) =>
      supabase.from("mural_avisos").select("id, titulo, mensagem, created_at").eq("autor_id", userId).order("id").range(de, ate),
    ),

    paginar((de, ate) =>
      supabase.from("push_tokens").select("id, plataforma, created_at").eq("user_id", userId).order("id").range(de, ate),
    ),
    paginar((de, ate) =>
      supabase
        .from("pagamentos_professor")
        .select("id, mes_referencia, valor, status, data_pagamento, forma_pagamento")
        .eq("professor_id", userId)
        .order("id")
        .range(de, ate),
    ),
  ]);

  if (perfil.error || !perfil.data) {
    throw new Error(perfil.error?.message ?? "Perfil não encontrado.");
  }

  return {
    perfil: perfil.data,
    vinculos: [
      ...comoAluno.map((v) => ({
        relacao: "responsável" as const,
        nome: v.responsavel?.full_name ?? null,
        desde: v.created_at,
      })),
      ...comoResponsavel.map((v) => ({
        relacao: "dependente" as const,
        nome: v.aluno?.full_name ?? null,
        desde: v.created_at,
      })),
    ],
    matriculas: matriculas.map((m) => ({ turma: m.turmas?.nome ?? "(turma removida)", ativo: m.ativo, desde: m.data_matricula })),
    turmasQueLeciona: lecionadas.map((t) => t.turmas?.nome ?? "(turma removida)"),
    listaDeEspera: espera.map((l) => ({ turma: l.turmas?.nome ?? "(turma removida)", desde: l.created_at })),
    pedidosDeMatricula: pedidos.map((p) => ({
      turma: p.turmas?.nome ?? "(turma removida)",
      situacao: p.status,
      pedidoEm: p.created_at,
      decididoEm: p.decidido_em,
    })),
    presencas: presencas.map((p) => ({
      data: p.aulas?.data ?? null,
      turma: p.aulas?.turmas?.nome ?? "(turma removida)",
      presente: p.presente,
      registradaEm: p.created_at,
    })),
    graduacoes: graduacoes.map((g) => ({
      data: g.data,
      categoria: g.faixa_categoria,
      faixa: g.faixa,
      grau: g.grau,
      observacao: g.observacao,
    })),
    avaliacoes: avaliacoes.map((a) => ({
      data: a.data,
      notaGeral: a.nota_geral,
      comentario: a.comentario,
      criterios: (a.avaliacao_criterios ?? []).map((c) => ({ criterio: c.criterio, nota: c.nota })),
    })),
    mensalidades: mensalidades.map((m) => ({
      referencia: m.mes_referencia,
      tipo: m.tipo,
      descricao: m.descricao,
      valor: m.valor,
      situacao: m.status,
      vencimento: m.data_vencimento,
      pagoEm: m.data_pagamento,
      formaDePagamento: m.forma_pagamento,
    })),
    mensagensDeTurma: mensagensDeTurma.map((m) => ({
      turma: m.turmas?.nome ?? "(turma removida)",
      mensagem: m.mensagem,
      em: m.created_at,
    })),
    mensagensDiretas: mensagensDiretas.map((m) => ({ mensagem: m.mensagem, em: m.created_at })),
    avisosNoMural: mural.map((m) => ({ titulo: m.titulo, mensagem: m.mensagem, em: m.created_at })),
    aparelhos: aparelhos.map((a) => ({ plataforma: a.plataforma, desde: a.created_at })),
    pagamentosRecebidos: pagamentos.map((p) => ({
      referencia: p.mes_referencia,
      valor: p.valor,
      situacao: p.status,
      pagoEm: p.data_pagamento,
      formaDePagamento: p.forma_pagamento,
    })),
  };
}
