import { describe, it, expect } from "vitest";
import { barPackFrom } from "../components/MobileCartBar";

describe("barPackFrom", () => {
  it("is (2 tickets with fees + room) / 2", () => {
    expect(barPackFrom(40, 100)).toBe(90);
    expect(barPackFrom(43.5, 49.04)).toBe(68.02);
  });
  it("needs both prices", () => {
    expect(barPackFrom(40, null)).toBeNull();
    expect(barPackFrom(0, 100)).toBeNull();
    expect(barPackFrom(40, Infinity)).toBeNull();
  });
});
