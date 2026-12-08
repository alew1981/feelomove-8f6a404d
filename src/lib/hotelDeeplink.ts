/**
 * Enlace directo a la ficha del hotel en nuestra web de reservas (Nuitee / LiteAPI whitelabel).
 * Formato documentado: https://docs.nuitee.com/docs/deeplinking-to-whitelabel
 *   /hotels/{hotelId}?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&occupancies=<base64 JSON>&language=es&currency=EUR
 * Los precios de lite_tbl_event_hotel_prices son por habitación doble (2 adultos).
 */
const WL_BASE = "https://feelomove.nuitee.link";

export function nuiteeHotelUrl(opts: {
  hotelId?: string | null;
  checkin?: string | null;
  checkout?: string | null;
  adults?: number;
  locale?: string;
}): string | undefined {
  const { hotelId, checkin, checkout, adults = 2, locale = "es" } = opts;
  if (!hotelId) return undefined;
  const params = new URLSearchParams();
  if (checkin) params.set("checkin", checkin.slice(0, 10));
  if (checkout) params.set("checkout", checkout.slice(0, 10));
  try {
    params.set("occupancies", btoa(JSON.stringify([{ adults }])));
  } catch {
    /* btoa no disponible: Nuitee usa su ocupación por defecto */
  }
  params.set("language", locale === "en" ? "en" : "es");
  params.set("currency", "EUR");
  return `${WL_BASE}/hotels/${encodeURIComponent(hotelId)}?${params.toString()}`;
}
