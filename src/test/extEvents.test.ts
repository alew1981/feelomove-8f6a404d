import { describe, it, expect } from "vitest";
import { extEventPath, dateRange, saleHost, hotelNightPrice, pick, pickFaq, extEventJsonLd, type ExtEvent } from "../lib/extEvents";
import { localePath, toCanonicalPath } from "../lib/i18nRoutes";

const fib: ExtEvent = {
  id: 5, slug: "fib-2027", nombre: "FIB Benicàssim 2027", tipo: "festival", fecha_inicio: "2027-07-15", fecha_fin: "2027-07-17",
  ciudad: "Benicàssim", provincia: "Castellón", recinto: "Recinto FIB", lat: "40.058", lon: "0.07", enlace_venta: "https://www.fiberfib.com/tickets",
  cartel: ["Supergrass", "White Lies"],
};

describe("extEvents", () => {
  it("rutas ES/EN y cambio de idioma", () => {
    expect(extEventPath("fib-2027", "es")).toBe("/donde-dormir/fib-2027");
    expect(extEventPath("fib-2027", "en")).toBe("/en/where-to-stay/fib-2027");
    expect(localePath("/donde-dormir/fib-2027", "en")).toBe("/en/where-to-stay/fib-2027");
    expect(toCanonicalPath("/en/where-to-stay/fib-2027")).toBe("/donde-dormir/fib-2027");
  });
  it("fechas", () => {
    expect(dateRange("2027-07-15", "2027-07-17", "es")).toBe("15–17 de julio de 2027");
    expect(dateRange("2027-07-15", "2027-07-17", "en")).toBe("15–17 July 2027");
    expect(dateRange("2027-06-19", "2027-06-19", "es")).toBe("19 de junio de 2027");
    expect(dateRange("2027-04-29", "2027-05-01", "es")).toBe("29 de abril – 1 de mayo de 2027");
  });
  it("vendedor y precios: nunca inventados", () => {
    expect(saleHost(fib.enlace_venta)).toBe("fiberfib.com");
    expect(saleHost("no es url")).toBe("");
    expect(hotelNightPrice({ ext_event_id: 5, hotel_id: "x", name: "H", min_price: null, selling_price: null })).toBeNull();
    expect(hotelNightPrice({ ext_event_id: 5, hotel_id: "x", name: "H", min_price: "90", selling_price: "99.5" })).toBe(99.5);
  });
  it("textos con español de respaldo", () => {
    const c = { slug: "fib-2027", intro_es: "Hola", seo_title_en: "FIB: where to stay", faq_es: [{ q: "¿Cuándo?", a: "En julio" }, { q: "", a: "x" }] };
    expect(pick(c, "intro", "en")).toBe("Hola");
    expect(pick(c, "seo_title", "en")).toBe("FIB: where to stay");
    expect(pickFaq(c, "en")).toEqual([{ q: "¿Cuándo?", a: "En julio" }]);
  });
  it("JSON-LD: Festival con lugar, oferta y FAQ", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ld = extEventJsonLd(fib, { slug: "fib-2027", faq_es: [{ q: "¿Cuándo?", a: "En julio" }] }, "es") as { "@graph": Record<string, any>[] };
    const ev = ld["@graph"][0];
    expect(ev["@type"]).toBe("Festival");
    expect(ev.location.address.addressLocality).toBe("Benicàssim");
    expect(ev.location.geo.latitude).toBe(40.058);
    expect(ev.offers.url).toBe(fib.enlace_venta);
    expect(ev.performer).toHaveLength(2);
    expect(ld["@graph"][1]["@type"]).toBe("FAQPage");
  });
});
