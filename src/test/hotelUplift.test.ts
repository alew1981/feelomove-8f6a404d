import { describe, it, expect } from "vitest";
import { upliftCopy } from "../lib/hotelUplift";

const row = (o = {}) => ({ event_id: "1", hoteles: 15, subida_pct: 48, subida_pct_mostrar: 48, sold_out: false, mostrar_bloque: true, motivo: "subida", ...o });

describe("Asegura el hotel", () => {
  it("cifra validada, redondeada hacia abajo a múltiplos de 5", () => {
    expect(upliftCopy(row(), 12, "es")?.text).toBe("Esa noche, los hoteles cercanos cuestan de media un 45 % más que otras noches. Los mejor situados suelen llenarse antes.");
    expect(upliftCopy(row({ subida_pct_mostrar: "52" }), 12, "en")?.text).toBe("That night, nearby hotels cost on average 50% more than on other nights. The best-located ones tend to fill up first.");
    expect(upliftCopy(row({ hoteles: 8, subida_pct_mostrar: 30 }), 3, "es")?.variant).toBe("cifra");
  });
  it("usa subida_pct_mostrar, nunca subida_pct", () => {
    expect(upliftCopy(row({ subida_pct: 92, subida_pct_mostrar: 9 }), 5, "es")?.text).toContain("un 5 % más");
  });
  it("más del doble desde +100 %", () => {
    expect(upliftCopy(row({ subida_pct_mostrar: 114 }), 5, "es")?.text).toContain("más del doble");
    expect(upliftCopy(row({ subida_pct_mostrar: 100 }), 5, "en")?.variant).toBe("doble");
  });
  it("sin cifra validada o con menos de 8 hoteles: texto general sin número ni 'esa noche'", () => {
    for (const r of [row({ subida_pct_mostrar: null }), row({ subida_pct_mostrar: undefined, subida_pct: 200 }), row({ hoteles: 7 })])
      for (const l of ["es", "en"] as const) {
        const c = upliftCopy(r, 4, l);
        expect(c?.variant).toBe("sin_cifra");
        expect(c?.text).not.toMatch(/\d|%|doble|twice|esa noche|that night/i);
      }
  });
  it("agotado, aunque la subida sea negativa", () => {
    const c = upliftCopy(row({ sold_out: true, motivo: "agotado", subida_pct: -36, subida_pct_mostrar: null }), 10, "es");
    expect(c?.variant).toBe("agotado");
    expect(c?.title).toBe("¿Ya tienes entrada? Reserva ya tu hotel");
  });
  it("se oculta sin hoteles disponibles, sin dato o si la vista no lo pide", () => {
    expect(upliftCopy(row(), 0, "es")).toBeNull();
    expect(upliftCopy(null, 10, "es")).toBeNull();
    expect(upliftCopy(row({ mostrar_bloque: false }), 10, "es")).toBeNull();
  });
  it("nunca promete cancelación ni últimas habitaciones", () => {
    for (const r of [row(), row({ subida_pct_mostrar: 120 }), row({ subida_pct_mostrar: null }), row({ sold_out: true, motivo: "agotado" })])
      for (const l of ["es", "en"] as const) expect(upliftCopy(r, 5, l)?.text).not.toMatch(/cancel|últimas|last rooms|por este concierto/i);
  });
});
