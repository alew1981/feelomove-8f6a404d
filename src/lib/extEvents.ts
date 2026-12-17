/**
 * Eventos que Ticketmaster no vende (festivales grandes, giras de otro promotor).
 * Página "Dónde dormir": hoteles cerca + enlace a la venta de entradas de quien la hace.
 * Tablas de BBDD: ext_events (solo se leen las de publicado=true), ext_event_hotels, ext_event_content.
 * Sin imports con "@/": lo usa también el prerender (vite.config no resuelve el alias).
 */

export type ExtLang = "es" | "en";

export interface ExtEvent {
  id: number;
  slug: string;
  nombre: string;
  tipo: "festival" | "concierto" | "gira";
  fecha_inicio: string;
  fecha_fin: string;
  ciudad: string;
  provincia?: string | null;
  pais?: string | null;
  recinto?: string | null;
  lat?: number | string | null;
  lon?: number | string | null;
  ciudades_hotel?: string[] | null;
  web_oficial?: string | null;
  enlace_venta?: string | null;
  cartel?: string[] | null;
  artista?: string | null;
}

export interface ExtEventContent {
  slug: string;
  seo_title_es?: string | null;
  seo_title_en?: string | null;
  meta_description_es?: string | null;
  meta_description_en?: string | null;
  intro_es?: string | null;
  intro_en?: string | null;
  como_llegar_es?: string | null;
  como_llegar_en?: string | null;
  donde_dormir_es?: string | null;
  donde_dormir_en?: string | null;
  faq_es?: { q: string; a: string }[] | null;
  faq_en?: { q: string; a: string }[] | null;
}

export interface ExtEventHotel {
  ext_event_id: number;
  hotel_id: string;
  name: string;
  city?: string | null;
  stars?: number | string | null;
  rating?: number | string | null;
  review_count?: number | null;
  distance_km?: number | string | null;
  main_photo?: string | null;
  orden?: number | null;
  checkin?: string | null;
  checkout?: string | null;
  min_price?: number | string | null;
  selling_price?: number | string | null;
}

export const EXT_SEGMENT = { es: "donde-dormir", en: "where-to-stay" } as const;

export function extEventPath(slug: string, lang: ExtLang): string {
  return lang === "en" ? `/en/${EXT_SEGMENT.en}/${slug}` : `/${EXT_SEGMENT.es}/${slug}`;
}

/** Texto del campo en el idioma pedido, con el español de respaldo */
export function pick(c: ExtEventContent | null | undefined, field: string, lang: ExtLang): string {
  if (!c) return "";
  const v = (c as unknown as Record<string, unknown>)[`${field}_${lang}`] ?? (c as unknown as Record<string, unknown>)[`${field}_es`];
  return typeof v === "string" ? v.trim() : "";
}

export function pickFaq(c: ExtEventContent | null | undefined, lang: ExtLang): { q: string; a: string }[] {
  const list = (c && (lang === "en" ? c.faq_en : c.faq_es)) || (c && c.faq_es) || [];
  return Array.isArray(list) ? list.filter((f) => f && f.q && f.a) : [];
}

/** Párrafos de un texto largo (separados por línea en blanco o salto de línea) */
export function paragraphs(text: string): string[] {
  return text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
}

const fmt = (d: string, lang: ExtLang, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { timeZone: "UTC", ...opts });

/** "15–17 de julio de 2027" / "15–17 July 2027"; un solo día: "19 de junio de 2027" */
export function dateRange(start: string, end: string, lang: ExtLang): string {
  const full: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };
  if (!end || end.slice(0, 10) === start.slice(0, 10)) return fmt(start, lang, full);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  if (sameMonth) return `${fmt(start, lang, { day: "numeric" })}–${fmt(end, lang, full)}`;
  return `${fmt(start, lang, { day: "numeric", month: "long" })} – ${fmt(end, lang, full)}`;
}

/** Dominio donde se venden las entradas, para el botón ("fiberfib.com") */
export function saleHost(url?: string | null): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Precio por noche (habitación doble) solo si la tarifa existe; nunca inventado */
export function hotelNightPrice(h: ExtEventHotel): number | null {
  const v = Number(h.selling_price ?? h.min_price);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Hoteles del más cercano al más lejano al recinto (los que no tienen distancia, al final) */
export function sortByDistance<T extends ExtEventHotel>(hotels: T[]): T[] {
  const d = (h: T) => (h.distance_km == null || !Number.isFinite(Number(h.distance_km)) ? Infinity : Number(h.distance_km));
  return [...hotels].sort((a, b) => d(a) - d(b) || (a.orden ?? 0) - (b.orden ?? 0));
}

/** Datos estructurados: el evento + sus preguntas frecuentes */
export function extEventJsonLd(e: ExtEvent, c: ExtEventContent | null | undefined, lang: ExtLang, base = "https://feelomove.com") {
  const url = `${base}${extEventPath(e.slug, lang)}`;
  const event: Record<string, unknown> = {
    "@type": e.tipo === "festival" ? "Festival" : "MusicEvent",
    name: e.nombre,
    startDate: e.fecha_inicio,
    endDate: e.fecha_fin || e.fecha_inicio,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url,
    description: pick(c, "meta_description", lang) || undefined,
    location: {
      "@type": "Place",
      name: e.recinto || e.ciudad,
      address: {
        "@type": "PostalAddress",
        addressLocality: e.ciudad,
        addressRegion: e.provincia || undefined,
        addressCountry: "ES",
      },
      ...(e.lat != null && e.lon != null ? { geo: { "@type": "GeoCoordinates", latitude: Number(e.lat), longitude: Number(e.lon) } } : {}),
    },
  };
  const performers = e.artista ? [e.artista] : (e.cartel || []).slice(0, 10);
  if (performers.length) event.performer = performers.map((name) => ({ "@type": "MusicGroup", name }));
  if (e.enlace_venta) event.offers = { "@type": "Offer", url: e.enlace_venta, availability: "https://schema.org/InStock" };
  const faq = pickFaq(c, lang);
  const graph: Record<string, unknown>[] = [event];
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}
