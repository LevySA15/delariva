import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // O app Android é baixado direto do site. Sem isto o navegador pode tentar abrir o arquivo em vez de baixar,
        // e o cache não pode segurar uma versão velha depois de um APK novo.
        source: "/delariva-saj.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="delariva-saj.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
