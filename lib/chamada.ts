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
