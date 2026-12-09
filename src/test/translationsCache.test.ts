import { describe, it, expect, beforeEach, vi } from "vitest";
import { readCachedTranslations, writeCachedTranslations } from "@/contexts/LanguageContext";

describe("caché de traducciones", () => {
  beforeEach(() => localStorage.clear());

  it("guarda y lee las filas", () => {
    expect(readCachedTranslations()).toBeUndefined();
    writeCachedTranslations([{ spanish_text: "Entradas", english_text: "Tickets" }]);
    expect(readCachedTranslations()?.get("Entradas")).toBe("Tickets");
  });

  it("caduca a las 24 h", () => {
    writeCachedTranslations([{ spanish_text: "Entradas", english_text: "Tickets" }]);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 25 * 60 * 60 * 1000);
    expect(readCachedTranslations()).toBeUndefined();
    vi.restoreAllMocks();
  });
});
