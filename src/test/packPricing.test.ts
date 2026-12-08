import { describe, it, expect } from "vitest";
import { packSummary, perPersonPrice, formatEur } from "@/lib/packPricing";

describe("packPricing: (entradas + habitación) / nº de entradas", () => {
  it("1 entrada de 18 € + 1,80 € de gastos y habitación de 70,20 €: la persona paga todo", () => {
    const s = packSummary([{ price: 18, fees: 1.8, quantity: 1 }], 70.2);
    expect(s.total).toBe(90);
    expect(s.perPerson).toBe(90);
  });

  it("2 entradas + habitación: por persona = total / 2", () => {
    const s = packSummary([{ price: 18, fees: 1.8, quantity: 2 }], 70.2);
    expect(s.total).toBe(109.8);
    expect(s.perPerson).toBe(54.9);
  });

  it("3 entradas + habitación: total / 3", () => {
    const s = packSummary([{ price: 30, fees: 3, quantity: 3 }], 90);
    expect(s.total).toBe(189);
    expect(s.perPerson).toBe(63);
  });

  it("sin hotel: por persona = precio de la entrada", () => {
    expect(packSummary([{ price: 30, fees: 3, quantity: 3 }]).perPerson).toBe(33);
  });

  it("el listado (2 entradas) usa la misma regla que la cesta", () => {
    expect(perPersonPrice(19.8, 70.2)).toBe(packSummary([{ price: 18, fees: 1.8, quantity: 2 }], 70.2).perPerson);
    expect(perPersonPrice(19.8, 70.2, 1)).toBe(90);
  });

  it("formato por idioma", () => {
    expect(formatEur(54.9)).toBe("54,90 €");
    expect(formatEur(54.9, "en")).toBe("€54.90");
  });
});
