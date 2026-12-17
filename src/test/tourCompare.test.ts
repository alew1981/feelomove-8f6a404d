import { describe, it, expect } from "vitest";
import { compareRows, visibleRows, eur, shortDate, cityName, type TourCompareRow } from "../lib/tourCompare";

const r = (o: Partial<TourCompareRow>): TourCompareRow => ({
  artist_slug: "kaleo", artista: "KALEO", ciudad: "Warsaw", ciudad_es: "Varsovia", pais: "Poland", es_espana: false,
  primera_fecha: "2027-03-19", slug: "kaleo-warsaw", entrada_min: "48.05", hotel_mediana_1n: "85", n_hoteles: 15,
  total_pp: "91", puesto: 1, n_paises: 5, tiene_espana: true, ...o,
});

const rows = [
  r({ slug: "mad", ciudad: "Madrid", ciudad_es: "Madrid", es_espana: true, total_pp: "143", puesto: 7 }),
  r({}),
  r({ slug: "mun", ciudad: "Munich", ciudad_es: "Múnich", total_pp: "107", puesto: 2 }),
  r({ slug: "bru", total_pp: "110", puesto: 3 }),
  r({ slug: "ber", total_pp: "112", puesto: 4 }),
  r({ slug: "ams", total_pp: "116", puesto: 5 }),
];

describe("Comparador de gira", () => {
  it("ordena de más barato a más caro y quita el evento actual", () => {
    expect(compareRows(rows).map((x) => x.slug)).toEqual(["kaleo-warsaw", "mun", "bru", "ber", "ams", "mad"]);
    expect(compareRows(rows, "kaleo-warsaw")[0].slug).toBe("mun");
  });
  it("solo artistas con España y 2+ países, y con precio", () => {
    expect(compareRows([r({ tiene_espana: false })])).toHaveLength(0);
    expect(compareRows([r({ n_paises: 1 })])).toHaveLength(0);
    expect(compareRows([r({ total_pp: "0" })])).toHaveLength(0);
  });
  it("sin desplegar: las 4 más baratas y siempre las de España", () => {
    const v = visibleRows(compareRows(rows), false).map((x) => x.slug);
    expect(v).toEqual(["kaleo-warsaw", "mun", "bru", "ber", "mad"]);
    expect(visibleRows(compareRows(rows), true)).toHaveLength(6);
  });
  it("formatos por idioma", () => {
    expect(eur("157.6", "es")).toBe("158 €");
    expect(eur(91, "en")).toBe("€91");
    expect(shortDate("2027-03-19", "es")).toBe("19 mar");
    expect(shortDate("2027-03-19", "en")).toBe("19 Mar");
    expect(cityName(rows[1], "es")).toBe("Varsovia");
    expect(cityName(rows[1], "en")).toBe("Warsaw");
  });
});
