import type { Metadata } from "next";
import { DocumentoLegal } from "@/components/documento-legal";
import { termosDeUso } from "@/lib/legal/termos";

export const metadata: Metadata = { title: "Termos de Uso · DELARIVA SAJ" };

export default function TermosPage() {
  return <DocumentoLegal doc={termosDeUso()} outro={{ href: "/privacidade", texto: "Política de Privacidade" }} />;
}
