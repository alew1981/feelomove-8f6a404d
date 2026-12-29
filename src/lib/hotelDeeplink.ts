/**
 * Enlace directo a la ficha del hotel en nuestra web de reservas (Nuitee / LiteAPI whitelabel).
 * Formato documentado: https://docs.nuitee.com/docs/deeplinking-to-whitelabel
 *   /hotels/{hotelId}?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&occupancies=<base64 JSON>&language=es&currency=EUR
 * Los precios de lite_tbl_event_hotel_prices son por habitación doble (2 adultos).
 */
const WL_BASE = "https://feelomove.nuitee.link";

/** Slug de la ficha actual (para clientReference: saber de qué ficha viene cada reserva) */
const currentSlug = (): string | null => {
  if (typeof window === "undefined") return null;
  const last = window.location.pathname.split("/").filter(Boolean).pop();
  return last ? decodeURIComponent(last).slice(0, 120) : null;
};

function commonParams(checkin?: string | null, checkout?: string | null, adults = 2, locale = "es", reference?: string | null) {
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
  const ref = reference === undefined ? currentSlug() : reference;
  if (ref) params.set("clientReference", ref);
  return params;
}

/** Búsqueda de hoteles de una ciudad en Nuitee (place_id de Google, de lite_tbl_city_mapping). */
export function nuiteeCityUrl(opts: {
  placeId?: string | null;
  checkin?: string | null;
  checkout?: string | null;
  adults?: number;
  locale?: string;
  reference?: string | null;
}): string | undefined {
  const { placeId, checkin, checkout, adults = 2, locale = "es", reference } = opts;
  if (!placeId) return undefined;
  const params = commonParams(checkin, checkout, adults, locale, reference);
  params.set("placeId", placeId);
  return `${WL_BASE}/hotels?${params.toString()}`;
}

export function nuiteeHotelUrl(opts: {
  hotelId?: string | null;
  checkin?: string | null;
  checkout?: string | null;
  adults?: number;
  locale?: string;
  reference?: string | null;
}): string | undefined {
  const { hotelId, checkin, checkout, adults = 2, locale = "es", reference } = opts;
  if (!hotelId) return undefined;
  const params = commonParams(checkin, checkout, adults, locale, reference);
  return `${WL_BASE}/hotels/${encodeURIComponent(hotelId)}?${params.toString()}`;
}
