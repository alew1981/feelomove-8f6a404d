import { describe, it, expect } from "vitest";
import { packPriceOf, MIN_PACK_HOTELS } from "../lib/listPack";

describe("packPriceOf", () => {
  it("shows the pack only with enough priced hotels", () => {
    expect(packPriceOf({ id: "1", per_person: 73.02, hotels_with_price: MIN_PACK_HOTELS })).toBe(73.02);
    expect(packPriceOf({ id: "1", per_person: 73.02, hotels_with_price: MIN_PACK_HOTELS - 1 })).toBeNull();
  });
  it("ignores missing or zero prices", () => {
    expect(packPriceOf({ id: "1", per_person: null, hotels_with_price: 20 })).toBeNull();
    expect(packPriceOf({ id: "1", per_person: 0, hotels_with_price: 20 })).toBeNull();
    expect(packPriceOf(undefined)).toBeNull();
  });
});
