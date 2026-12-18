import type { MetadataRoute } from "next";

// O que o navegador precisa para instalar o sistema na tela de início (iPhone: Safari > Compartilhar > Adicionar à Tela
// de Início; Android/Chrome: Instalar app). O ícone do iPhone vem de app/apple-icon.png.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DELARIVA SAJ",
    short_name: "DELARIVA",
    description: "Sistema Acadêmico Jiu-Jitsu da Academia DELARIVA",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
