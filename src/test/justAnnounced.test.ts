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
