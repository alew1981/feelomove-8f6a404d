import { describe, it, expect } from "vitest";
import { nuiteeCityUrl, nuiteeHotelUrl } from "@/lib/hotelDeeplink";

describe("Nuitee: búsqueda por ciudad y clientReference", () => {
  it("sin place_id no hay enlace", () => {
    expect(nuiteeCityUrl({ placeId: null, checkin: "2027-01-09" })).toBeUndefined();
  });
  it("con place_id lleva fechas, ocupación y referencia", () => {
    const u = new URL(nuiteeCityUrl({ placeId: "ChIJgTwKgJcpQg0RaSKMYcHeNsQ", checkin: "2027-01-09T00:00", checkout: "2027-01-10", reference: "warcry-xxv-aniversario-madrid" })!);
    expect(u.origin + u.pathname).toBe("https://feelomove.nuitee.link/hotels");
    expect(u.searchParams.get("placeId")).toBe("ChIJgTwKgJcpQg0RaSKMYcHeNsQ");
    expect(u.searchParams.get("checkin")).toBe("2027-01-09");
    expect(u.searchParams.get("occupancies")).toBeTruthy();
    expect(u.searchParams.get("clientReference")).toBe("warcry-xxv-aniversario-madrid");
  });
  it("la ficha de hotel toma el slug de la URL actual", () => {
    window.history.pushState({}, "", "/conciertos/warcry-xxv-aniversario-madrid");
    const u = new URL(nuiteeHotelUrl({ hotelId: "lp37166", checkin: "2027-01-09", checkout: "2027-01-10" })!);
    expect(u.searchParams.get("clientReference")).toBe("warcry-xxv-aniversario-madrid");
    window.history.pushState({}, "", "/");
  });
});
