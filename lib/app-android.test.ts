import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { CAMINHO_DO_APK, VERSAO_DO_APK } from "./app-android";

const raiz = join(__dirname, "..");
const ler = (caminho: string) => readFileSync(join(raiz, caminho), "utf8");

describe("app Android (download direto)", () => {
  it("a versão mostrada na página é a do Gradle", () => {
    const versaoDoGradle = ler("android/app/build.gradle").match(/versionName\s+"([^"]+)"/)?.[1];
    expect(versaoDoGradle).toBe(VERSAO_DO_APK);
  });

  it("o APK que a página oferece existe em public/ e é um arquivo de instalação de verdade", () => {
    const arquivo = join(raiz, "public", CAMINHO_DO_APK);
    expect(existsSync(arquivo), "gere com `npm run apk`").toBe(true);
    expect(statSync(arquivo).size).toBeGreaterThan(1_000_000);
    // .apk é um .zip: começa com "PK".
    expect(readFileSync(arquivo).subarray(0, 2).toString("latin1")).toBe("PK");
  });

  it("o proxy deixa o APK passar direto (sem exigir login)", () => {
    expect(ler("proxy.ts")).toMatch(/\(\?:[^)]*\|apk\)\$/);
  });

  it("o servidor entrega o APK como arquivo para baixar, sem cache velho", async () => {
    const regras = (await nextConfig.headers?.()) ?? [];
    const regra = regras.find((r) => r.source === CAMINHO_DO_APK);
    expect(regra).toBeDefined();
    const cabecalhos = Object.fromEntries((regra?.headers ?? []).map((h) => [h.key, h.value]));
    expect(cabecalhos["Content-Type"]).toBe("application/vnd.android.package-archive");
    expect(cabecalhos["Content-Disposition"]).toContain("attachment");
    expect(cabecalhos["Cache-Control"]).toContain("must-revalidate");
  });

  it("a chave de assinatura e as senhas nunca entram no repositório (que é público)", () => {
    const gitignore = ler(".gitignore");
    for (const padrao of ["*.jks", "*.keystore", "assinatura.properties"]) {
      expect(gitignore.split("\n")).toContain(padrao);
    }
    // O Gradle só lê a senha do arquivo fora do repositório; nenhuma senha escrita no build.
    const gradle = ler("android/app/build.gradle");
    expect(gradle).toMatch(/storePassword assinatura\['storePassword'\]/);
    expect(gradle).not.toMatch(/(storePassword|keyPassword)\s+["'][^"']+["']/);
  });
});
