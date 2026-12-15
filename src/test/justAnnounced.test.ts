import { describe, it, expect } from "vitest";
import { justAnnouncedSince, pickJustAnnounced, JUST_ANNOUNCED_FLOOR } from "../lib/justAnnounced";

describe("justAnnouncedSince", () => {
  it("no empieza antes de la carga masiva del 6-7 dic", () => {
    expect(justAnnouncedSince(new Date("2026-12-15T10:00:00Z"))).toBe(JUST_ANNOUNCED_FLOOR);
  });
  it("después son 14 días", () => {
    expect(justAnnouncedSince(new Date("2027-01-20T00:00:00Z"))).toBe("2027-01-06T00:00:00.000Z");
  });
});

describe("pickJustAnnounced", () => {
  const rows = [
    { a: "U2", c: "2026-12-10T00:00:00Z" },
    { a: "U2", c: "2026-12-11T00:00:00Z" },
    { a: "Estopa", c: "2026-12-09T00:00:00Z" },
    { a: "Viejo", c: "2026-12-07T00:00:00Z" },
    { a: "Sin fecha", c: null },
  ];
  it("filtra por ventana, ordena por alta y deja uno por artista", () => {
    const out = pickJustAnnounced(rows, { since: JUST_ANNOUNCED_FLOOR, limit: 12, createdAt: (r) => r.c, key: (r) => r.a });
    expect(out.map((r) => r.c)).toEqual(["2026-12-11T00:00:00Z", "2026-12-09T00:00:00Z"]);
  });
});

import { spainPriority, demandWeightsFromRows } from "../lib/justAnnounced";
describe("spainPriority", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  const latinoSevilla = { country_code: "ES", genre: "Latino", venue_city: "Sevilla", event_date: "2027-04-10" };
  const popBarcelona = { country_code: "ES", genre: "Pop/Rock", venue_city: "Barcelona", event_date: "2027-08-11" };
  it("fuera de España no puntúa", () => {
    expect(spainPriority({ ...latinoSevilla, country_code: "DE" }, now)).toBe(0);
  });
  it("sin pesos: latino en ciudad mediana a 3-6 meses va primero", () => {
    expect(spainPriority(latinoSevilla, now)).toBe(15);
    expect(spainPriority(popBarcelona, now)).toBe(11);
  });
  it("con pesos de Search Console manda la demanda real", () => {
    const w = demandWeightsFromRows([
      { dim: "genre", key: "Pop/Rock", weight: 3 },
      { dim: "genre", key: "Latino", weight: 0.2 },
      { dim: "city", key: "Barcelona", weight: 2 },
      { dim: "city", key: "Sevilla", weight: 0.5 },
    ]);
    expect(spainPriority(popBarcelona, now, w)).toBeGreaterThan(spainPriority(latinoSevilla, now, w));
  });
  it("tabla vacía = sin pesos", () => {
    expect(demandWeightsFromRows([])).toBeNull();
  });
});
