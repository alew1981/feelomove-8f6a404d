import { describe, it, expect } from "vitest";
import { buildFestivalCards, festivalDates, festivalsSpainJsonLd, hotelFrom } from "../lib/festivalsSpain";

describe("festivalDates", () => {
  it("formats one day, same month and across months", () => {
    expect(festivalDates("2027-06-03", "2027-06-03")).toBe("3 Jun 2027");
    expect(festivalDates("2027-06-03", "2027-06-05")).toBe("3–5 Jun 2027");
    expect(festivalDates("2027-06-26", "2027-08-14")).toBe("26 Jun – 14 Aug 2027");
  });
});

describe("hotelFrom", () => {
  it("needs at least 5 priced hotels", () => {
    expect(hotelFrom([90, 80, 70, 60])).toBeNull();
    expect(hotelFrom([90, 80, 70, 60, 0, null])).toBeNull();
    expect(hotelFrom([90, 80, 70, 60, 55])).toBe(55);
  });
});

describe("buildFestivalCards", () => {
  const tm = [
    { id: 2, slug: "matinee-easter-28", name: "Matinée Easter Weekend Day 3", venue_name: "X", venue_city: "Barcelona", event_type: "festival", event_date: "2027-03-28T20:00:00" },
    { id: 1, slug: "matinee-easter-26", name: "Matinée Easter Weekend Day 1", venue_name: "X", venue_city: "Barcelona", event_type: "festival", event_date: "2027-03-26T20:00:00" },
    { id: 3, slug: "matinee-gold", name: "Matinée Gold", venue_name: "Y", venue_city: "Mataró", event_type: "festival", event_date: "2027-03-20T20:00:00" },
  ];
  const ext = [
    { id: 10, slug: "sonar-2027", fecha_inicio: "2027-06-17", fecha_fin: "2027-06-19" },
    { id: 11, slug: "fib-2027", fecha_inicio: "2026-07-16", fecha_fin: "2026-07-19" },
  ];
  const cards = buildFestivalCards(tm, ext, new Map([["1", [100, 120, 130, 140, 150]]]), new Map([[10, [80, 90]]]));

  it("sorts by date, keeps only the target year and the right city", () => {
    expect(cards.map((c) => c.key)).toEqual(["matinee", "sonar"]);
    const m = cards[0];
    expect(m.start).toBe("2027-03-26");
    expect(m.end).toBe("2027-03-28");
    expect(m.href).toBe("/en/festivals/matinee-easter-26");
    expect(m.hotelFrom).toBe(100);
  });

  it("links non-Ticketmaster festivals to where-to-stay and hides the price with few hotels", () => {
    const s = cards[1];
    expect(s.href).toBe("/en/where-to-stay/sonar-2027");
    expect(s.hotelFrom).toBeNull();
    expect(s.ticketmaster).toBe(false);
  });

  it("builds ItemList + FAQPage JSON-LD", () => {
    const ld = festivalsSpainJsonLd(cards, "https://feelomove.com") as { "@graph": { "@type": string }[] };
    expect(ld["@graph"].map((g) => g["@type"])).toEqual(["ItemList", "FAQPage"]);
  });
});
