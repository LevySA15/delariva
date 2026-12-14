import { destinoDeRetorno } from "@/lib/redirecionamento";
import { CadastroForm } from "./cadastro-form";

export default async function CadastroPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  // Quem veio do QR do check-in e ainda não tem conta cria a conta e volta para o check-in.
  const { next } = await searchParams;
  return <CadastroForm next={destinoDeRetorno(next)} />;
}
