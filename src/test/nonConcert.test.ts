import { describe, it, expect } from "vitest";
import { isNonConcert } from "@/lib/nonConcert";

describe("isNonConcert", () => {
  it("detecta suplementos que no son conciertos", () => {
    for (const n of ["Ticketmaster Suite Berlin", "90s Super Show | Box seat", "Andrea Berg | Logen-Seat in der Ticketmaster Suite", "Megadeth | Sky Lounge", "U2 | Hospitality Packages", "THOMAS BERGERSEN LIVE | MEET & GREET UPLIFT", "Camping Inferno | Graspop Metal Meeting 2027", "Lowlands 2027 - EASY CAMP - Pharaoh 2P", "Lowlands 2027 - GLLAMCAMP DELLUXE - Air 2P", "DTRH 2027 - THE BIG EASY - Belltent 2P Easy", "Simply Red | Venue Premium Packages", "James Blunt | Vinyl Room Upgrade (ticket not included)"]) {
      expect(isNonConcert(n)).toBe(true);
    }
  });
  it("deja los conciertos y festivales normales", () => {
    for (const n of ["Bachfest Lounge | Chillout in den Komponistenhäusern", "Pinkpop 2027 | WEEKEND INCL. CAMPING (17 t/m 21 juni 2027)", "Karol G", "Muse", "Miguel Campello - Concert Music Festival", "Lowlands 2027 - Group ticket"]) {
      expect(isNonConcert(n)).toBe(false);
    }
  });
  it("quita Venue Premium Experiences pero deja be•at Premium Experience", () => {
    expect(isNonConcert("Simply Red | Venue Premium Experiences")).toBe(true);
    expect(isNonConcert("be•at Premium Dance Experience")).toBe(false);
  });
});
