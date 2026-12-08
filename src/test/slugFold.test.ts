import { describe, it, expect } from "vitest";
import { normalizeToSlug } from "@/lib/slugUtils";
import { CITY_SLUG_REDIRECTS } from "@/lib/citySlugRedirects";

describe("slugs de ciudad iguales que en la BD (unaccent)", () => {
  it.each([
    ["Łódź", "lodz"],
    ["Malmö", "malmo"],
    ["Liège", "liege"],
    ["Neustadt an der Weinstraße", "neustadt-an-der-weinstrasse"],
    ["Bielsko-Biała", "bielsko-biala"],
    ["Plzeň", "plzen"],
  ])("%s → %s", (name, slug) => {
    expect(normalizeToSlug(name)).toBe(slug);
  });

  it("redirige los slugs viejos", () => {
    expect(CITY_SLUG_REDIRECTS["od"]).toBe("lodz");
  });
});
