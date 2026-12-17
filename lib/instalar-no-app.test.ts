import { describe, expect, it } from "vitest";
import { situacaoDaInstalacao } from "./instalar-no-app";

const SAFARI_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const CHROME_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1";
const INSTAGRAM_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.113";
const SAFARI_IPAD_COMO_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const CHROME_LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const BASE = { plataforma: "iPhone", pontosDeToque: 5, instalado: false };

describe("situacaoDaInstalacao", () => {
  it("Safari no iPhone, ainda no navegador: mostra como instalar", () => {
    expect(situacaoDaInstalacao({ ...BASE, userAgent: SAFARI_IPHONE })).toBe("instalar");
  });

  it("iPad novo se apresenta como Mac, mas tem tela de toque: também mostra", () => {
    expect(
      situacaoDaInstalacao({ userAgent: SAFARI_IPAD_COMO_MAC, plataforma: "MacIntel", pontosDeToque: 5, instalado: false }),
    ).toBe("instalar");
  });

  it("já aberto pelo ícone da tela de início: não mostra nada", () => {
    expect(situacaoDaInstalacao({ ...BASE, userAgent: SAFARI_IPHONE, instalado: true })).toBe("nenhuma");
  });

  it("outro navegador ou navegador de dentro de aplicativo no iPhone: manda abrir no Safari", () => {
    expect(situacaoDaInstalacao({ ...BASE, userAgent: CHROME_IPHONE })).toBe("abrir-no-safari");
    expect(situacaoDaInstalacao({ ...BASE, userAgent: INSTAGRAM_IPHONE })).toBe("abrir-no-safari");
  });

  it("Android, Mac de verdade (sem toque) e computador: não mostra nada", () => {
    expect(situacaoDaInstalacao({ userAgent: CHROME_ANDROID, plataforma: "Linux armv8l", pontosDeToque: 5, instalado: false })).toBe("nenhuma");
    expect(situacaoDaInstalacao({ userAgent: SAFARI_IPAD_COMO_MAC, plataforma: "MacIntel", pontosDeToque: 0, instalado: false })).toBe("nenhuma");
    expect(situacaoDaInstalacao({ userAgent: CHROME_LINUX, plataforma: "Linux x86_64", pontosDeToque: 0, instalado: false })).toBe("nenhuma");
  });
});
