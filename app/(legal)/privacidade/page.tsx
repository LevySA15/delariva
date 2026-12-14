import type { Metadata } from "next";
import { DocumentoLegal } from "@/components/documento-legal";
import { politicaDePrivacidade } from "@/lib/legal/privacidade";

export const metadata: Metadata = { title: "Política de Privacidade · DELARIVA SAJ" };

export default function PrivacidadePage() {
  return <DocumentoLegal doc={politicaDePrivacidade()} outro={{ href: "/termos", texto: "Termos de Uso" }} />;
}
