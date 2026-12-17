import { describe, it, expect } from "vitest";
import { upliftCopy } from "../lib/hotelUplift";

const row = (o = {}) => ({ event_id: "1", hoteles: 15, subida_pct: 48, sold_out: false, mostrar_bloque: true, motivo: "subida", ...o });

describe("Asegura el hotel", () => {
  it("cifra redondeada hacia abajo a múltiplos de 5 con 8+ hoteles", () => {
    expect(upliftCopy(row(), 12, "es", true)?.text).toBe("Esa noche, los hoteles cercanos cuestan de media un 45 % más que otras noches. Los mejor situados suelen llenarse antes.");
    expect(upliftCopy(row({ subida_pct: "52" }), 12, "en", true)?.text).toBe("That night, nearby hotels cost on average 50% more than on other nights. The best-located ones tend to fill up first.");
    expect(upliftCopy(row({ hoteles: 8, subida_pct: 30 }), 3, "es", true)?.variant).toBe("cifra");
  });
  it("más del doble desde +100 %", () => {
    expect(upliftCopy(row({ subida_pct: 114 }), 5, "es", true)?.text).toContain("más del doble");
    expect(upliftCopy(row({ subida_pct: 100 }), 5, "en", true)?.variant).toBe("doble");
  });
  it("sin cifra con 5-7 hoteles", () => {
    const c = upliftCopy(row({ hoteles: 7, subida_pct: 98 }), 4, "es", true);
    expect(c?.variant).toBe("sin_cifra");
    expect(c?.text).not.toMatch(/\d/);
  });
  it("con la cifra apagada (por defecto) nunca enseña porcentaje ni 'más caros esa noche'", () => {
    for (const r of [row(), row({ subida_pct: 120 }), row({ hoteles: 6 })])
      for (const l of ["es", "en"] as const) {
        const c = upliftCopy(r, 5, l);
        expect(c?.variant).toBe("sin_cifra");
        expect(c?.text).not.toMatch(/\d|%|doble|twice|esa noche|that night/i);
      }
  });
  it("agotado, aunque la subida sea negativa", () => {
    const c = upliftCopy(row({ sold_out: true, motivo: "agotado", subida_pct: -36 }), 10, "es");
    expect(c?.variant).toBe("agotado");
    expect(c?.title).toBe("¿Ya tienes entrada? Reserva ya tu hotel");
  });
  it("se oculta sin hoteles disponibles, sin dato o si la vista no lo pide", () => {
    expect(upliftCopy(row(), 0, "es")).toBeNull();
    expect(upliftCopy(null, 10, "es")).toBeNull();
    expect(upliftCopy(row({ mostrar_bloque: false }), 10, "es")).toBeNull();
  });
  it("nunca promete cancelación ni últimas habitaciones", () => {
    for (const r of [row(), row({ subida_pct: 120 }), row({ hoteles: 6 }), row({ sold_out: true, motivo: "agotado" })])
      for (const l of ["es", "en"] as const) for (const f of [true, false]) expect(upliftCopy(r, 5, l, f)?.text).not.toMatch(/cancel|últimas|last rooms|por este concierto/i);
  });
});
