// Regras do cartão "Aulas de hoje": quais turmas têm aula hoje e em que pé está a chamada de cada uma.
// Sem acesso ao banco, para poder ser testado direto.

export type TurmaParaChamada = {
  id: string;
  nome: string;
  horarioInicio: string; // "19:00:00", como vem do banco
  horarioFim: string;
  diasSemana: number[]; // 0 = domingo ... 6 = sábado
  ativo: boolean;
};

/** Turmas ativas com aula no dia da semana `diaSemana`, da mais cedo para a mais tarde (empate: nome). */
export function aulasDeHoje<T extends TurmaParaChamada>(turmas: T[], diaSemana: number): T[] {
  return turmas
    .filter((t) => t.ativo && t.diasSemana.includes(diaSemana))
    .sort(
      (a, b) =>
        a.horarioInicio.localeCompare(b.horarioInicio) || a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

/** "9 de 12 presentes" (singular só quando a turma tem um aluno). */
export function textoPresentes(presentes: number, matriculados: number): string {
  return `${presentes} de ${matriculados} ${matriculados === 1 ? "presente" : "presentes"}`;
}

/** Quantos dos alunos da lista foram marcados; ignora repetidos e ids que não estavam na lista. */
export function contarPresentes(alunoIds: string[], marcados: string[]): number {
  const lista = new Set(alunoIds);
  return new Set(marcados.filter((id) => lista.has(id))).size;
}

/**
 * A lista de presença na tela. `marcados` = o que o professor vê marcado agora; `base` = o que o servidor
 * tinha na última leitura. A diferença entre as duas é o que o professor mexeu.
 */
export type ListaChamada = { marcados: Set<string>; base: Set<string> };

/** Alunos que o professor marcou ou desmarcou em relação ao que a tela mostrava (na ordem da lista). */
export function idsAlterados(alunoIds: string[], lista: ListaChamada): string[] {
  return alunoIds.filter((id) => lista.marcados.has(id) !== lista.base.has(id));
}

export type LinhaPresenca = { alunoId: string; presente: boolean };

/**
 * O que gravar ao salvar a chamada. `sobrescrever` = alunos que o professor mexeu (a escolha dele vale, mesmo
 * que o banco tenha outro valor). `soInserir` = o resto: ganha registro só se ainda não tiver, para uma lista
 * antiga na tela não desfazer um check-in por QR feito depois.
 */
export function planejarGravacao(
  alunoIds: string[],
  marcados: Set<string>,
  alterados: Set<string>,
): { sobrescrever: LinhaPresenca[]; soInserir: LinhaPresenca[] } {
  const sobrescrever: LinhaPresenca[] = [];
  const soInserir: LinhaPresenca[] = [];
  for (const alunoId of alunoIds) {
    const linha = { alunoId, presente: marcados.has(alunoId) };
    (alterados.has(alunoId) ? sobrescrever : soInserir).push(linha);
  }
  return { sobrescrever, soInserir };
}

/**
 * Junta o que o servidor tem agora com a tela. Quem o professor não mexeu adota o valor do servidor (um
 * check-in por QR feito depois que a página abriu aparece marcado); quem ele mexeu mantém a escolha dele.
 * A base passa a ser a do servidor, então a escolha do professor continua contando como alteração até salvar.
 */
export function mesclarComServidor(
  alunoIds: string[],
  lista: ListaChamada,
  servidor: Set<string>,
): ListaChamada {
  const marcados = new Set<string>();
  const base = new Set<string>();
  for (const id of alunoIds) {
    const mexeu = lista.marcados.has(id) !== lista.base.has(id);
    if (servidor.has(id)) base.add(id);
    if (mexeu ? lista.marcados.has(id) : servidor.has(id)) marcados.add(id);
  }
  return { marcados, base };
}

export type ResumoChamada = {
  /** pendente: ninguém foi registrado hoje · registrada: já tem presenças · sem_alunos: não há quem chamar */
  estado: "pendente" | "registrada" | "sem_alunos";
  presentes: number;
  matriculados: number;
};

/**
 * `registros` = linhas de presença da aula de hoje (presente ou falta); `presentes` = só as presentes.
 * O check-in por QR grava apenas presentes, por isso "registrada" basta ter qualquer linha.
 */
export function resumirChamada(entrada: {
  matriculados: number;
  registros: number;
  presentes: number;
}): ResumoChamada {
  const { matriculados, registros, presentes } = entrada;
  if (matriculados === 0) return { estado: "sem_alunos", presentes: 0, matriculados: 0 };
  return { estado: registros > 0 ? "registrada" : "pendente", presentes, matriculados };
}

/**
 * Registros e presentes da aula de hoje, contando SÓ quem está matriculado agora. A presença de quem saiu depois de
 * treinar (conta excluída, matrícula encerrada) fica no histórico, mas não entra no "N de M presentes" de hoje:
 * sem isso o cartão mostrava "2 de 1 presente".
 */
export function contarDaChamada(
  matriculadosIds: Iterable<string>,
  presencas: readonly { alunoId: string; presente: boolean }[],
): { registros: number; presentes: number } {
  const matriculados = new Set(matriculadosIds);
  let registros = 0;
  let presentes = 0;
  for (const p of presencas) {
    if (!matriculados.has(p.alunoId)) continue;
    registros += 1;
    if (p.presente) presentes += 1;
  }
  return { registros, presentes };
}
