import type { UserRole } from "./domain";

// Perfis que a própria pessoa pode escolher ao criar a conta. Dono e professor NÃO entram aqui:
// quem dá esses acessos é o dono, em Configurações > Usuários. A mesma regra vale no banco
// (migration 0026), que é quem realmente segura — esta lista só evita oferecer/enviar o que seria barrado.
export const PERFIS_DE_CADASTRO = ["aluno", "aluno_menor", "responsavel"] as const satisfies readonly UserRole[];

export type PerfilDeCadastro = (typeof PERFIS_DE_CADASTRO)[number];

export function perfilDeCadastro(valor: unknown): PerfilDeCadastro {
  return PERFIS_DE_CADASTRO.find((perfil) => perfil === valor) ?? "aluno";
}
