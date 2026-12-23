import { describe, it, expect } from "vitest";
import { showTravelBlock, travelFaq, travelPackFrom, travelSections, travelFaqLd, type VenueTravelRow } from "../lib/venueTravel";

const row: VenueTravelRow = {
  event_id: "1",
  venue_name: "Live Las Ventas",
  venue_city: "Madrid",
  airport_en: "Madrid-Barajas (MAD).",
  transfer_en: "Metro line 8.",
  getting_there_en: "Ventas station, lines 2 and 5.",
  where_to_stay_en: null,
  faq_en: [{ q: "Closest metro?", a: "Ventas." }, { q: "", a: "x" }],
};

describe("venueTravel", () => {
  it("shows the block only with a getting-there text", () => {
    expect(showTravelBlock(row)).toBe(true);
    expect(showTravelBlock({ ...row, getting_there_en: null })).toBe(false);
    expect(showTravelBlock({ ...row, getting_there_en: "  " })).toBe(false);
    expect(showTravelBlock(null)).toBe(false);
  });

  it("leaves out empty sections and keeps the order", () => {
    expect(travelSections(row).map((s) => s.key)).toEqual(["airport", "transfer", "getting_there"]);
    expect(travelSections(row)[2].title).toBe("Getting to Live Las Ventas");
  });

  it("drops incomplete FAQ entries and builds FAQPage items", () => {
    const faq = travelFaq(row);
    expect(faq).toHaveLength(1);
    expect(travelFaqLd(faq)[0]).toEqual({ "@type": "Question", name: "Closest metro?", acceptedAnswer: { "@type": "Answer", text: "Ventas." } });
    expect(travelFaq({ ...row, faq_en: null })).toEqual([]);
  });

  it("prices per person as (2 tickets + room) / 2", () => {
    expect(travelPackFrom(50, 120)).toBe(110);
    expect(travelPackFrom(0, 120)).toBeNull();
    expect(travelPackFrom(50, null)).toBeNull();
    expect(travelPackFrom(50, Infinity)).toBeNull();
  });
});
