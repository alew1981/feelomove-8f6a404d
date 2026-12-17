/**
 * Radar de preventas: conciertos cuyas entradas salen a la venta en los próximos 14 días.
 * Fuente: vista public.v_radar_preventas (BBDD), una fila por artista + ciudad + país + domain.
 * Sin imports con "@/": lo usa también el prerender.
 */
import { cityLabel } from "./cityNames";

export type PresaleLang = "es" | "en";

export interface PresaleRow {
  sale_a_la_venta: string; // hora de Madrid, sin zona: "2026-12-18 10:00:00"
  dia_venta?: string | null;
  artista: string;
  ciudad: string;
  pais?: string | null;
  domain: string;
  n_fechas?: number | null;
  primera_fecha: string;
  ultima_fecha?: string | null;
  slugs?: string[] | null;
  recintos?: string[] | null;
  precio_desde?: number | string | null;
  imagen?: string | null;
}

export interface PresaleStop {
  city: string;
  firstDate: string;
  lastDate: string;
  slug: string | null;
}

export interface PresaleGroup {
  artist: string;
  domain: string;
  saleAt: string;
  stops: PresaleStop[];
  minPrice: number | null;
  image: string | null;
}

export const PRESALES_PATH = { es: "/preventas", en: "/en/presales" } as const;

const VENUE_WORDS = /\b(arena|palacio|wizink)\b|premium$/i;

/** Recintos que la API pone como artista ("Kungsbacka Teater", "WiZink Center"…) */
export function isVenueAsArtist(r: PresaleRow): boolean {
  const a = (r.artista || "").trim().toLowerCase();
  if (!a) return true;
  if ((r.recintos || []).some((v) => (v || "").trim().toLowerCase() === a)) return true;
  return VENUE_WORDS.test(r.artista);
}

/** Agrupa por artista dentro de un mismo domain: "Trentemøller · Barcelona y Madrid" */
export function groupPresales(rows: PresaleRow[], opts: { spain: boolean; limit?: number }): PresaleGroup[] {
  const list = rows
    .filter((r) => (opts.spain ? r.domain === "spain" : r.domain !== "spain"))
    .filter((r) => !isVenueAsArtist(r))
    .sort((a, b) => a.sale_a_la_venta.localeCompare(b.sale_a_la_venta) || a.primera_fecha.localeCompare(b.primera_fecha));
  const by = new Map<string, PresaleGroup>();
  for (const r of list) {
    const key = `${r.domain}|${r.artista.trim().toLowerCase()}`;
    let g = by.get(key);
    if (!g) {
      g = { artist: r.artista.trim(), domain: r.domain, saleAt: r.sale_a_la_venta, stops: [], minPrice: null, image: null };
      by.set(key, g);
    }
    g.stops.push({ city: r.ciudad, firstDate: r.primera_fecha, lastDate: r.ultima_fecha || r.primera_fecha, slug: (r.slugs || [])[0] || null });
    const p = Number(r.precio_desde);
    if (Number.isFinite(p) && p > 0 && (g.minPrice == null || p < g.minPrice)) g.minPrice = p;
    if (!g.image && r.imagen) g.image = r.imagen;
    if (r.sale_a_la_venta < g.saleAt) g.saleAt = r.sale_a_la_venta;
  }
  const out = [...by.values()];
  for (const g of out) g.stops.sort((a, b) => a.firstDate.localeCompare(b.firstDate));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

const loc = (lang: PresaleLang) => (lang === "en" ? "en-GB" : "es-ES");

/** "12 may 2027" / "12 May 2027" */
export function shortDate(d: string, lang: PresaleLang): string {
  return new Date(`${d.slice(0, 10)}T12:00:00Z`)
    .toLocaleDateString(loc(lang), { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })
    .replace(".", "");
}

/** Hora de Madrid sin zona → instante real (para saber si ya ha pasado) */
export function madridToDate(s: string): Date {
  const iso = s.trim().replace(" ", "T").slice(0, 19);
  const asUtc = new Date(`${iso}Z`);
  // Desfase de Madrid en ese instante (1 h en invierno, 2 h en verano)
  const madrid = new Date(asUtc.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  const utc = new Date(asUtc.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(asUtc.getTime() - (madrid.getTime() - utc.getTime()));
}

/** "Venta: jue 18 dic, 10:00" o "Ya a la venta" */
export function saleLabel(saleAt: string, lang: PresaleLang, now: Date = new Date()): { label: string; onSale: boolean } {
  if (madridToDate(saleAt) <= now) return { label: lang === "en" ? "On sale now" : "Ya a la venta", onSale: true };
  const d = new Date(`${saleAt.slice(0, 10)}T12:00:00Z`);
  const day = d.toLocaleDateString(loc(lang), { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(",", "");
  const time = saleAt.slice(11, 16);
  return { label: `${lang === "en" ? "On sale" : "Venta"}: ${day}, ${time}`, onSale: false };
}

/** "Barcelona (12 may 2027) y Madrid (13 may 2027)" */
export function stopsText(stops: PresaleStop[], lang: PresaleLang): string {
  const parts = stops.map((s) => `${cityLabel(s.city, lang)} (${shortDate(s.firstDate, lang)})`);
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "y"} ${parts[parts.length - 1]}`;
}

export function eventHref(slug: string | null, lang: PresaleLang): string | null {
  if (!slug) return null;
  return lang === "en" ? `/en/tickets/${slug}` : `/conciertos/${slug}`;
}
