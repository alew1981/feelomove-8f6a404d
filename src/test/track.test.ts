import { describe, it, expect } from "vitest";
import { track, GA4_ID } from "@/lib/track";

describe("track", () => {
  it("envía a dataLayer el evento de GTM y la llamada gtag para GA4", () => {
    (window as unknown as { dataLayer: unknown[] }).dataLayer = [];
    track("click_hotel", { placement: "hotel_card" });
    const dl = (window as unknown as { dataLayer: unknown[] }).dataLayer;
    expect(dl[0]).toMatchObject({ event: "click_hotel", placement: "hotel_card" });
    const args = Array.from(dl[1] as ArrayLike<unknown>);
    expect(args[0]).toBe("event");
    expect(args[1]).toBe("click_hotel");
    expect(args[2]).toMatchObject({ placement: "hotel_card", send_to: GA4_ID });
    expect(Object.prototype.toString.call(dl[1])).toBe("[object Arguments]");
  });
});
