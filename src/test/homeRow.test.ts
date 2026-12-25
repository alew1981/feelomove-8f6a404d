import { describe, it, expect } from "vitest";
import { homeRowDate } from "@/components/HomeRow";

describe("homeRowDate", () => {
  const now = new Date("2026-12-25T10:00:00Z");
  it("shows day and month in the current year", () => {
    expect(homeRowDate("2026-12-31T20:00:00Z", "es", now)).toBe("31 DIC");
  });
  it("adds the short year for next year, in English too", () => {
    expect(homeRowDate("2027-05-14T20:00:00Z", "es", now)).toBe("14 MAY 27");
    expect(homeRowDate("2027-08-02T20:00:00Z", "en", now)).toBe("2 AUG 27");
  });
  it("hides placeholder and empty dates", () => {
    expect(homeRowDate("9999-12-31T00:00:00Z", "es", now)).toBeNull();
    expect(homeRowDate(null, "es", now)).toBeNull();
  });
});
