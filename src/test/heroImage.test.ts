import { describe, it, expect } from "vitest";
import { heroImageUrls } from "../lib/heroImage";

describe("Foto principal de la ficha", () => {
  it("móvil: ImageKit 480px q60 con la ruta de Ticketmaster", () => {
    expect(heroImageUrls("https://s1.ticketm.net/dam/a/09b/abc_EVENT_DETAIL_PAGE_16_9.jpg").mobileSrc)
      .toBe("https://ik.imagekit.io/feelomove/tr:w-480,q-60,f-auto/dam/a/09b/abc_EVENT_DETAIL_PAGE_16_9.jpg");
  });
  it("normaliza sufijos de Ticketmaster y usa la grande si no hay estándar", () => {
    expect(heroImageUrls(null, "https://s1.ticketm.net/img/tat/dam/a/1/x_CUSTOM.jpg").mobileSrc)
      .toBe("https://ik.imagekit.io/feelomove/tr:w-480,q-60,f-auto/img/tat/dam/a/1/x_TABLET_LANDSCAPE_16_9.jpg");
  });
  it("sin imagen: placeholder y sin foto móvil", () => {
    expect(heroImageUrls(null, null)).toEqual({ src: "/placeholder.svg", srcSet: "", showOnMobile: false, mobileSrc: null });
  });
});
