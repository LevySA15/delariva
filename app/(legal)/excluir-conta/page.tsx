import type { Metadata } from "next";
import { DocumentoLegal } from "@/components/documento-legal";
import { paginaDeExclusao } from "@/lib/legal/exclusao";

export const metadata: Metadata = { title: "Excluir minha conta · DELARIVA SAJ" };

export default function ExcluirContaPage() {
  return <DocumentoLegal doc={paginaDeExclusao()} outro={{ href: "/privacidade", texto: "Política de Privacidade" }} />;
}
