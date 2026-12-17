import { describe, it, expect } from "vitest";
import { groupPresales, isVenueAsArtist, saleLabel, stopsText, madridToDate, eventHref, type PresaleRow } from "../lib/presales";
import { localePath } from "../lib/i18nRoutes";

const row = (o: Partial<PresaleRow>): PresaleRow => ({
  sale_a_la_venta: "2026-12-18 10:00:00", artista: "Trentemøller", ciudad: "Madrid", domain: "spain", primera_fecha: "2027-05-13",
  slugs: ["trentemoller-madrid"], recintos: ["La Riviera"], precio_desde: "33.50", ...o,
});

describe("radar de preventas", () => {
  it("quita recintos que salen como artista", () => {
    expect(isVenueAsArtist(row({ artista: "Kungsbacka Teater", recintos: ["Kungsbacka Teater"] }))).toBe(true);
    expect(isVenueAsArtist(row({ artista: "WiZink Center" }))).toBe(true);
    expect(isVenueAsArtist(row({ artista: "Ziggo Dome Premium" }))).toBe(true);
    expect(isVenueAsArtist(row({}))).toBe(false);
  });
  it("agrupa un artista en varias ciudades y separa España del resto", () => {
    const rows = [
      row({}),
      row({ ciudad: "Barcelona", primera_fecha: "2027-05-12", slugs: ["trentemoller-barcelona"], precio_desde: "35" }),
      row({ artista: "Milo J", sale_a_la_venta: "2026-12-17 12:00:00" }),
      row({ artista: "Kygo", ciudad: "Hamburg", domain: "germany" }),
    ];
    const es = groupPresales(rows, { spain: true });
    expect(es.map((g) => g.artist)).toEqual(["Milo J", "Trentemøller"]);
    expect(es[1].stops.map((s) => s.city)).toEqual(["Barcelona", "Madrid"]);
    expect(es[1].minPrice).toBe(33.5);
    expect(groupPresales(rows, { spain: false }).map((g) => g.artist)).toEqual(["Kygo"]);
    expect(stopsText(es[1].stops, "es")).toBe("Barcelona (12 may 2027) y Madrid (13 may 2027)");
  });
  it("hora de Madrid y etiqueta de venta", () => {
    expect(madridToDate("2026-12-18 10:00:00").toISOString()).toBe("2026-12-18T09:00:00.000Z");
    expect(madridToDate("2027-07-01 10:00:00").toISOString()).toBe("2027-07-01T08:00:00.000Z");
    const before = new Date("2026-12-17T20:00:00Z");
    expect(saleLabel("2026-12-18 10:00:00", "es", before).label).toBe("Venta: vie 18 dic, 10:00");
    expect(saleLabel("2026-12-18 10:00:00", "en", before).label).toBe("On sale: Fri 18 Dec, 10:00");
    expect(saleLabel("2026-12-18 10:00:00", "es", new Date("2026-12-18T09:30:00Z"))).toEqual({ label: "Ya a la venta", onSale: true });
  });
  it("rutas", () => {
    expect(eventHref("milo-j-madrid", "en")).toBe("/en/tickets/milo-j-madrid");
    expect(localePath("/preventas", "en")).toBe("/en/presales");
  });
});
