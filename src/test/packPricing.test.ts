import { describe, it, expect } from "vitest";
import { packSummary, perPersonPrice, formatEur } from "@/lib/packPricing";

describe("packPricing", () => {
  it("1 entrada de 18 € + 1,80 € de gastos y hotel de 70,20 € para 2 (caso Bilbao)", () => {
    const s = packSummary([{ price: 18, fees: 1.8, quantity: 1 }], 70.2);
    expect(s.total).toBe(90);
    expect(s.perPerson).toBe(54.9);
    expect(formatEur(s.perPerson)).toBe("€54.90");
  });

  it("el listado usa el mismo cálculo que la cesta", () => {
    expect(perPersonPrice(19.8, 70.2)).toBe(packSummary([{ price: 18, fees: 1.8, quantity: 1 }], 70.2).perPerson);
  });

  it("2 entradas + hotel: total = 2 entradas + habitación, por persona = total / 2", () => {
    const s = packSummary([{ price: 18, fees: 1.8, quantity: 2 }], 70.2);
    expect(s.total).toBe(109.8);
    expect(s.perPerson).toBe(54.9);
  });

  it("sin hotel: por persona = precio de la entrada", () => {
    expect(packSummary([{ price: 30, fees: 3, quantity: 3 }]).perPerson).toBe(33);
  });
});
