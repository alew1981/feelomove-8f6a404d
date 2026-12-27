import { describe, it, expect } from "vitest";
import { tourText, comparativaIsStale, NEUTRAL_COMPARATIVA } from "../lib/tourCompare";

const base = { artist_slug: "harry-styles", comparativa_es: "Madrid es la apuesta segura.", comparativa_en: "Madrid is the safe bet." };

describe("comparativa de gira según el cálculo en vivo", () => {
  it("muestra el texto escrito cuando el cálculo de hoy coincide", () => {
    const c = { ...base, espana_mejor: true, espana_mejor_live: true };
    expect(tourText(c, "comparativa", "es")).toBe("Madrid es la apuesta segura.");
    expect(tourText(c, "comparativa", "en")).toBe("Madrid is the safe bet.");
  });
  it("cambia al texto neutro si España ya no sale la más barata", () => {
    const c = { ...base, espana_mejor: true, espana_mejor_live: false };
    expect(comparativaIsStale(c)).toBe(true);
    expect(tourText(c, "comparativa", "es")).toBe(NEUTRAL_COMPARATIVA.es);
    expect(tourText(c, "comparativa", "en")).toBe(NEUTRAL_COMPARATIVA.en);
  });
  it("cambia al neutro también en el caso contrario (texto 'otra ciudad sale más barata' con España primera)", () => {
    expect(comparativaIsStale({ espana_mejor: false, espana_mejor_live: true })).toBe(true);
  });
  it("sin dato en vivo deja el texto como está", () => {
    const c = { ...base, espana_mejor: true, espana_mejor_live: null };
    expect(tourText(c, "comparativa", "es")).toBe("Madrid es la apuesta segura.");
  });
  it("no toca otros campos", () => {
    const c = { ...base, intro_es: "Intro", espana_mejor: true, espana_mejor_live: false };
    expect(tourText(c, "intro", "es")).toBe("Intro");
  });
});
