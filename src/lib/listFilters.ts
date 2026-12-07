/**
 * Filtros comunes de los listados de eventos (Conciertos, Festivales, Eventos,
 * Destino, Género y Artista). Una sola lógica para que todas las páginas
 * filtren igual: país, ciudad, género, artista, mes, solo con entradas, VIP y orden.
 */
import { matchesSearch } from "@/lib/searchUtils";
import { countryCode } from "@/utils/country";

export type SortKey = "date-asc" | "date-desc" | "price-asc" | "price-desc" | "recent";

export interface ListFilterValues {
  q: string;
  country: string; // "all" | "ES" | "NL" ...
  city: string;
  genre: string;
  artist: string;
  month: string; // "all" | "YYYY-MM"
  available: boolean;
  vip: boolean;
  sort: SortKey;
}

/** Cómo leer cada dato del elemento (cada página tiene campos distintos). */
export interface ListAccessors<T> {
  text?: (item: T) => (string | null | undefined)[];
  city?: (item: T) => string | null | undefined;
  genre?: (item: T) => string | null | undefined;
  artists?: (item: T) => (string | null | undefined)[];
  date?: (item: T) => string | null | undefined;
  price?: (item: T) => number | null | undefined;
  soldOut?: (item: T) => boolean | null | undefined;
  country?: (item: T) => string;
  vip?: (item: T) => boolean;
  created?: (item: T) => number;
}

const COUNTRY_BY_TLD: Record<string, string> = { es: "ES", nl: "NL", de: "DE", be: "BE", pt: "PT", pl: "PL", se: "SE", it: "IT", cz: "CZ" };

/**
 * País (ISO-2) de un evento: columna country_code si existe; si no, venue_country;
 * si no, el dominio de Ticketmaster del enlace (ticketmaster.nl → NL). Por defecto ES.
 */
export const countryOfEvent = (e: any): string => {
  const code = e?.country_code;
  if (typeof code === "string" && code.length === 2) return code.toUpperCase();
  if (typeof e?.venue_country === "string" && e.venue_country.trim()) return countryCode(e.venue_country);
  const url: string = e?.url || e?.event_url || e?.ticket_url || "";
  const m = /ticketmaster\.([a-z]{2})(?:[/:?]|$)/i.exec(url);
  if (m && COUNTRY_BY_TLD[m[1].toLowerCase()]) return COUNTRY_BY_TLD[m[1].toLowerCase()];
  return "ES";
};

export const COUNTRY_NAMES: Record<string, { es: string; en: string }> = {
  ES: { es: "España", en: "Spain" },
  NL: { es: "Países Bajos", en: "Netherlands" },
  DE: { es: "Alemania", en: "Germany" },
  BE: { es: "Bélgica", en: "Belgium" },
  PT: { es: "Portugal", en: "Portugal" },
  PL: { es: "Polonia", en: "Poland" },
  SE: { es: "Suecia", en: "Sweden" },
  IT: { es: "Italia", en: "Italy" },
  CZ: { es: "República Checa", en: "Czech Republic" },
};

export const countryName = (code: string, locale: string) =>
  COUNTRY_NAMES[code]?.[locale === "en" ? "en" : "es"] ?? code;

/** Slug de país para la URL (?pais=paises-bajos) */
const COUNTRY_SLUGS: Record<string, string> = {
  ES: "espana", NL: "paises-bajos", DE: "alemania", BE: "belgica", PT: "portugal",
  PL: "polonia", SE: "suecia", IT: "italia", CZ: "republica-checa",
};
export const countryToSlug = (code: string) => (code === "all" ? "todos" : COUNTRY_SLUGS[code] ?? code.toLowerCase());
export const countryFromSlug = (slug: string | null): string | null => {
  if (!slug) return null;
  if (slug === "todos" || slug === "all") return "all";
  const EN: Record<string, string> = { spain: "ES", netherlands: "NL", "the-netherlands": "NL", holanda: "NL", holland: "NL", germany: "DE", belgium: "BE",
    poland: "PL", sweden: "SE", italy: "IT", "czech-republic": "CZ", czechia: "CZ", chequia: "CZ" };
  if (EN[slug]) return EN[slug];
  const hit = Object.entries(COUNTRY_SLUGS).find(([, s]) => s === slug);
  if (hit) return hit[0];
  return /^[a-z]{2}$/i.test(slug) ? slug.toUpperCase() : null;
};

const MONTHS_ES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const isRealDate = (d?: string | null) => !!d && !d.startsWith("9999");
export const monthKey = (d?: string | null) => (isRealDate(d) ? d!.slice(0, 7) : null);

/** Opciones de mes "Enero 2027" a partir de las fechas de los eventos */
export const monthOptions = (dates: (string | null | undefined)[], locale: string) => {
  const names = locale === "en" ? MONTHS_EN : MONTHS_ES;
  const set = new Set<string>();
  dates.forEach((d) => { const k = monthKey(d); if (k) set.add(k); });
  return [...set].sort().map((k) => ({ value: k, label: `${names[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}` }));
};

export const uniqueSorted = (values: (string | null | undefined)[]) =>
  [...new Set(values.filter((v): v is string => !!v && v.trim() !== ""))].sort((a, b) => a.localeCompare(b, "es"));

export const isVipEvent = (e: any) =>
  (e?.badges || []).some((b: string) => /vip/i.test(b)) || /vip/i.test(e?.name || e?.event_name || "") || e?.is_package === true;

/** ¿Pasa el elemento los filtros? `skip` deja fuera filtros que la página no usa. */
export function matchesListFilters<T>(item: T, f: ListFilterValues, a: ListAccessors<T>): boolean {
  if (f.q && a.text && !a.text(item).some((s) => matchesSearch(s || "", f.q))) return false;
  if (f.country !== "all" && a.country && a.country(item) !== f.country) return false;
  if (f.city !== "all" && a.city && a.city(item) !== f.city) return false;
  if (f.genre !== "all" && a.genre && a.genre(item) !== f.genre) return false;
  if (f.artist !== "all" && a.artists && !a.artists(item).includes(f.artist)) return false;
  if (f.month !== "all" && a.date && monthKey(a.date(item)) !== f.month) return false;
  if (f.available) {
    // Dato real de Ticketmaster si la vista lo trae; si no, precio > 0 y no agotado
    const real = (item as { has_real_availability?: boolean | null } | null)?.has_real_availability;
    const soldOut = a.soldOut ? a.soldOut(item) === true : false;
    if (soldOut) return false;
    if (typeof real === "boolean") { if (!real) return false; }
    else if (a.price && !(Number(a.price(item) || 0) > 0)) return false;
  }
  if (f.vip && a.vip && !a.vip(item)) return false;
  return true;
}

/** Ordena según la opción elegida. Las fechas "por confirmar" (9999) van al final. */
export function sortList<T>(items: T[], sort: SortKey, a: ListAccessors<T>): T[] {
  const time = (x: T) => {
    const d = a.date?.(x);
    return isRealDate(d) ? new Date(d!).getTime() : Number.MAX_SAFE_INTEGER;
  };
  const price = (x: T) => Number(a.price?.(x) || 0);
  const out = [...items];
  switch (sort) {
    case "date-desc":
      return out.sort((x, y) => (time(y) === Number.MAX_SAFE_INTEGER ? -1 : time(x) === Number.MAX_SAFE_INTEGER ? 1 : time(y) - time(x)));
    case "price-asc":
      return out.sort((x, y) => (price(x) || Infinity) - (price(y) || Infinity));
    case "price-desc":
      return out.sort((x, y) => price(y) - price(x));
    case "recent":
      return a.created ? out.sort((x, y) => a.created!(y) - a.created!(x)) : out;
    case "date-asc":
    default:
      return out.sort((x, y) => time(x) - time(y));
  }
}
