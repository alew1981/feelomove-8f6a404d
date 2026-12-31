// Prerender SEO estático en build (sin servidor).
import { eventSeoOverride, EXTRA_REDIRECTS } from "../lib/eventSeoOverrides";
import { cityLabel } from "../lib/cityNames";
import { NEUTRAL_COMPARATIVA, comparativaIsStale } from "../lib/tourCompare";
import { isServiceOnly } from "../lib/serviceOnly";
import { heroImageUrls } from "../lib/heroImage";
import { type VenueTravelRow, VENUE_TRAVEL_COLUMNS, showTravelBlock, travelFaq, travelFaqLd, travelSections } from "../lib/venueTravel";
// Escribe dist/<ruta>/index.html para eventos, artistas y ciudades (ES + EN), copiando el
// index.html de la app y cambiando <html lang>, <title>, meta description, canonical, hreflang,
// Open Graph, JSON-LD y un contenido visible dentro de #root (H1, fecha, sala, precio, enlaces).
// React reemplaza ese contenido al montar y react-helmet-async borra los tags con data-rh.
// Si algo falla, el build sigue: solo se pierde el prerender.
import { createClient } from "@supabase/supabase-js";
import { buildFetch } from "./buildSnapshot";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { countryCode } from "./country";
import { CITY_MONTH_MIN_EVENTS, cityMonthPath, monthKeyOf, monthLabel, monthSlug } from "../lib/cityMonth";
import { isNonConcert } from "../lib/nonConcert";
import { justAnnouncedSince, pickJustAnnounced } from "../lib/justAnnounced";
import { COMPLIANCE } from "../config/compliance";
import { FESTIVALS_SPAIN_FAQ, FESTIVALS_SPAIN_INTRO, FESTIVALS_SPAIN_PATH, FESTIVALS_SPAIN_SEO, fetchFestivalCards, festivalDates, festivalsSpainJsonLd } from "../lib/festivalsSpain";
import { type PresaleRow, groupPresales, saleLabel, stopsText, eventHref, PRESALES_PATH } from "../lib/presales";
import { type ExtEvent, type ExtEventContent, type ExtEventHotel, extEventPath, pick, pickFaq, paragraphs, dateRange, saleHost, hotelNightPrice, extEventJsonLd, sortByDistance } from "../lib/extEvents";

const BASE = "https://feelomove.com";
export const SUPABASE_URL = "https://wcyjuytpxxqailtixept.supabase.co";
export const SUPABASE_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndjeWp1eXRweHhxYWlsdGl4ZXB0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ2MDMzMzksImV4cCI6MjA4MDE3OTMzOX0.hp94Zif6FlBkKEa3vXVGUOVeesjDnBQWvNb0uktgj2I";

type Lang = "es" | "en";

interface EventRow {
  slug: string;
  event_type: string | null;
  name: string | null;
  event_date: string | null;
  og_title: string | null;
  meta_description: string | null;
  og_image: string | null;
  additional_metadata: Record<string, any> | null;
  canonical_url?: string | null;
}

interface EventInfo {
  slug: string;
  isFestival: boolean;
  name: string;
  artist: string;
  city: string;
  venue: string;
  date: string | null;
  minPrice: number | null;
  image: string | null;
  /** Foto móvil de la ficha (misma URL que Producto.tsx) */
  heroMobile: string | null;
  titleEs: string;
  descEs: string;
  soldOut: boolean;
  cancelled: boolean;
  address: string | null;
  country: string;
  canonical: string | null;
  createdAt: string | null;
  /** tm_tbl_events.id, for v_event_venue_travel */
  id: string | null;
}

const esc = (s: string) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const slugify = (s: string) =>
  s
    // ł/ø/ß/đ/æ/œ/þ: NFD no las descompone y la BD sí (unaccent)
    .replace(/[łŁøØßđĐæÆœŒþÞ]/g, (c) => ({ ł: "l", Ł: "l", ø: "o", Ø: "o", ß: "ss", đ: "d", Đ: "d", æ: "ae", Æ: "ae", œ: "oe", Œ: "oe", þ: "th", Þ: "th" } as Record<string, string>)[c] || c)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function fmtDate(iso: string | null, lang: Lang): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime()) || d.getFullYear() > 2100) return "";
  return d.toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Madrid",
  });
}

function fmtPrice(n: number, lang: Lang) {
  return lang === "en" ? `€${n.toFixed(2)}` : `${n.toFixed(2).replace(".", ",")} €`;
}

function eventPath(e: EventInfo, lang: Lang) {
  if (lang === "en") return `/en/${e.isFestival ? "festivals" : "tickets"}/${e.slug}`;
  return `/${e.isFestival ? "festivales" : "conciertos"}/${e.slug}`;
}

interface PageSpec {
  pathEs: string;
  pathEn: string;
  lang: Lang;
  title: string;
  description: string;
  image?: string | null;
  ogType?: string;
  jsonLd?: Record<string, unknown> | null;
  bodyHtml: string;
  canonicalEs?: string | null;
  robots?: string;
  /** Page that only exists in English: no "es" alternate, x-default = EN */
  enOnly?: boolean;
  /** Foto principal en móvil: preload en el <head> para que baje junto con el HTML */
  preloadMobileImage?: string | null;
}

// La cabecera fija de index.html (fallback SEO y esqueleto) viene en inglés y la traduce un
// script del navegador, que en las páginas prerenderizadas no se ejecuta: se deja en su idioma aquí.
export function localizeShell(html: string, lang: "es" | "en"): string {
  const es = lang === "es";
  const nav = es
    ? '<nav aria-label="Navegación principal"><a href="/conciertos">Conciertos</a><a href="/festivales">Festivales</a><a href="/destinos">Destinos</a><a href="/artistas">Artistas</a><a href="/musica">Géneros musicales</a></nav>'
    : '<nav aria-label="Main navigation"><a href="/en/tickets">Concerts</a><a href="/en/festivals">Festivals</a><a href="/en/destinations">Destinations</a><a href="/en/artists">Artists</a><a href="/en/music">Music genres</a></nav>';
  html = html.replace(/<nav aria-label="Main navigation">[\s\S]*?<\/nav>/, nav);
  html = html.replace(
    /<nav class="nav-skeleton" aria-label="Navigation">[\s\S]*?<\/nav>/,
    es
      ? '<nav class="nav-skeleton" aria-label="Navegación"><a href="/conciertos" class="nav-item" style="color:transparent;">Conciertos</a><a href="/festivales" class="nav-item" style="color:transparent;">Festivales</a><a href="/destinos" class="nav-item" style="color:transparent;">Destinos</a></nav>'
      : '<nav class="nav-skeleton" aria-label="Navigation"><a href="/en/tickets" class="nav-item" style="color:transparent;">Concerts</a><a href="/en/festivals" class="nav-item" style="color:transparent;">Festivals</a><a href="/en/destinations" class="nav-item" style="color:transparent;">Destinations</a></nav>',
  );
  if (es) {
    html = html.replace('<div class="breadcrumb">Home</div>', '<div class="breadcrumb">Inicio</div>');
    html = html.replace('aria-label="Event image"', 'aria-label="Imagen del evento"');
    html = html.replace('<p class="title">feelomove+ · Concerts and festivals</p>', '<p class="title">feelomove+ · Conciertos y festivales</p>');
  }
  return html;
}

function renderPage(template: string, p: PageSpec): string {
  const path = p.lang === "en" ? p.pathEn : p.pathEs;
  const canonical = p.lang === "es" && p.canonicalEs ? p.canonicalEs : `${BASE}${path}`;
  const head = [
    `<link rel="canonical" href="${esc(canonical)}" data-rh="true">`,
    ...(p.enOnly ? [] : [`<link rel="alternate" hreflang="es" href="${esc(BASE + p.pathEs)}" data-rh="true">`]),
    `<link rel="alternate" hreflang="en" href="${esc(BASE + p.pathEn)}" data-rh="true">`,
    `<link rel="alternate" hreflang="x-default" href="${esc(BASE + (p.enOnly ? p.pathEn : p.pathEs))}" data-rh="true">`,
    `<meta property="og:title" content="${esc(p.title)}" data-rh="true">`,
    `<meta property="og:description" content="${esc(p.description)}" data-rh="true">`,
    `<meta property="og:url" content="${esc(canonical)}" data-rh="true">`,
    `<meta property="og:type" content="${esc(p.ogType || "website")}" data-rh="true">`,
    `<meta property="og:site_name" content="FEELOMOVE+" data-rh="true">`,
    `<meta property="og:locale" content="${p.lang === "en" ? "en_GB" : "es_ES"}" data-rh="true">`,
    p.image ? `<meta property="og:image" content="${esc(p.image)}" data-rh="true">` : "",
    `<meta name="twitter:card" content="summary_large_image" data-rh="true">`,
    `<meta name="twitter:title" content="${esc(p.title)}" data-rh="true">`,
    `<meta name="twitter:description" content="${esc(p.description)}" data-rh="true">`,
    p.jsonLd
      ? `<script type="application/ld+json" data-rh="true">${JSON.stringify(p.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
    p.robots ? `<meta name="robots" content="${esc(p.robots)}" data-rh="true">` : "",
    p.preloadMobileImage
      ? `<link rel="preload" as="image" href="${esc(p.preloadMobileImage)}" fetchpriority="high" media="(max-width: 639px)">`
      : "",
    `<meta name="prerendered" content="true">`,
  ]
    .filter(Boolean)
    .join("\n    ");

  let html = localizeShell(template, p.lang === "en" ? "en" : "es");
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${p.lang}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"[^>]*>/,
    `<meta name="description" content="${esc(p.description)}" data-rh="true">`,
  );
  // El script i18n de index.html pone título/descr. genéricos en español: no en páginas prerenderizadas
  html = html.replace(
    "var isES = !location.pathname.startsWith('/en/') && location.pathname!=='/en';",
    "var isES = !location.pathname.startsWith('/en/') && location.pathname!=='/en';\n      if(document.querySelector('meta[name=\"prerendered\"]')){document.documentElement.lang=isES?'es':'en';return;}",
  );
  html = html.replace("</head>", `    ${head}\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root">${p.bodyHtml}</div>`);
  return html;
}

function writePage(distDir: string, path: string, html: string) {
  const file = resolve(distDir, "." + path, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const T = {
  es: {
    home: "Inicio",
    concerts: "Conciertos",
    festivals: "Festivales",
    destinations: "Destinos",
    from: "Entradas desde",
    buy: "Ver entradas y hoteles",
    soldOut: "Entradas agotadas",
    otherDates: "Otras fechas de",
    upcoming: "Próximos conciertos y festivales",
    hotel: "Reserva entradas + hotel cerca del recinto en FEELOMOVE+.",
    allIn: "Todos los conciertos en",
  },
  en: {
    home: "Home",
    concerts: "Concerts",
    festivals: "Festivals",
    destinations: "Destinations",
    from: "Tickets from",
    buy: "See tickets and hotels",
    soldOut: "Sold out",
    otherDates: "More dates for",
    upcoming: "Upcoming concerts and festivals",
    hotel: "Book tickets + a hotel near the venue with FEELOMOVE+.",
    allIn: "All concerts in",
  },
};

const box = (inner: string) =>
  `<main class="container mx-auto px-4 py-8" style="max-width:1100px;margin:0 auto;padding:32px 16px;font-family:Inter,system-ui,sans-serif">${inner}</main>`;

function eventList(events: EventInfo[], lang: Lang, limit = 50) {
  if (!events.length) return "";
  const items = events
    .slice(0, limit)
    .map((e) => {
      const date = fmtDate(e.date, lang);
      const price = e.minPrice ? ` · ${T[lang].from} ${fmtPrice(e.minPrice, lang)}` : "";
      return `<li><a href="${eventPath(e, lang)}">${esc(e.artist || e.name)} – ${esc(e.city)}${date ? ` · ${esc(date)}` : ""}${price}</a></li>`;
    })
    .join("");
  return `<ul>${items}</ul>`;
}

// "Recién anunciados": altas recientes, una por artista, para que Google vea los enlaces nuevos desde el primer día
const JUST_SINCE = justAnnouncedSince();
function justAnnouncedHtml(events: EventInfo[], lang: Lang, heading: string, limit = 12) {
  const list = pickJustAnnounced(events, { since: JUST_SINCE, limit, createdAt: (e) => e.createdAt, key: (e) => e.artist || e.name || e.slug });
  return list.length ? `<h2>${esc(heading)}</h2>${eventList(list, lang, limit)}` : "";
}

// Descarga todas las filas en páginas de 1.000 (PostgREST corta las respuestas largas).
async function fetchAll<T = any>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>, max = 50000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/**
 * Mínimo de eventos futuros para dar por buena la descarga (hoy hay ~6.000). Si Supabase no responde
 * (p. ej. 402 por cuota agotada el 28/12) o devuelve casi nada, el build debe FALLAR: un build
 * "correcto" sin datos sustituiría las ~27.000 páginas prerenderizadas por el index.html genérico
 * y dejaría los sitemaps vacíos. Con el build fallido, el hosting mantiene la versión anterior.
 */
export const MIN_FUTURE_EVENTS = 1000;

export async function assertBuildDataAvailable(): Promise<void> {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { fetch: buildFetch } });
  const { count, error } = await supabase
    .from("mv_events_meta_tags")
    .select("slug", { count: "exact", head: true })
    .gte("event_date", new Date().toISOString());
  if (error) throw new Error(`Supabase no responde (${error.code || ""} ${error.message || JSON.stringify(error)}): build cancelado para no publicar la web sin fichas`);
  if ((count ?? 0) < MIN_FUTURE_EVENTS) throw new Error(`Solo ${count ?? 0} eventos futuros (mínimo ${MIN_FUTURE_EVENTS}): build cancelado para no publicar la web sin fichas`);
  console.log(`✅ Datos disponibles: ${count} eventos futuros`);
}

export async function prerenderSeoPages(distDir: string, opts: { minEvents?: number } = {}): Promise<void> {
  const minEvents = opts.minEvents ?? MIN_FUTURE_EVENTS;
  const templatePath = resolve(distDir, "index.html");
  if (!existsSync(templatePath)) return;
  const template = readFileSync(templatePath, "utf8");
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { fetch: buildFetch } });
  const nowIso = new Date().toISOString();

  // ---------- Datos ----------
  const metaRows = await fetchAll((a, b) => supabase
    .from("mv_events_meta_tags")
    .select("slug,event_type,name,event_date,og_title,meta_description,og_image,additional_metadata,noindex,canonical_url")
    .gte("event_date", nowIso)
    .eq("noindex", false)
    .order("slug", { ascending: true })
    .range(a, b));

  const evRows = await fetchAll((a, b) => supabase
    .from("tm_tbl_events")
    .select("id,slug,sold_out,seats_available,cancelled,venue_address,venue_country,created_at,image_standard_url,image_large_url,is_transport")
    .gte("event_date", nowIso)
    .order("slug", { ascending: true })
    .range(a, b));
  const evBySlug = new Map((evRows || []).map((r: any) => [r.slug, r]));

  // "Coming from abroad" (EN pages of events in Spain): travel texts per venue
  const travelByEvent = new Map<string, VenueTravelRow>();
  {
    const { data: travelRows, error: travelError } = await supabase.from("v_event_venue_travel").select(VENUE_TRAVEL_COLUMNS);
    if (travelError) console.warn("[prerender] v_event_venue_travel:", travelError.message);
    for (const r of (travelRows || []) as VenueTravelRow[]) if (showTravelBlock(r)) travelByEvent.set(String(r.event_id), r);
  }

  if ((metaRows || []).length < minEvents) throw new Error(`Prerender: solo ${(metaRows || []).length} eventos descargados (mínimo ${minEvents})`);
  // Fichas solo de servicio (parking, bus, Fast Track, upgrades sin entrada): fuera de la lista de
  // eventos (listados, artista, ciudad, sitemap) y con su propia página noindex más abajo.
  const isServiceRow = (r: EventRow) => isServiceOnly({ name: r.name, is_transport: (evBySlug.get(r.slug) as any)?.is_transport });
  const serviceRows = ((metaRows || []) as EventRow[]).filter((r) => r.slug && isServiceRow(r));
  const events: EventInfo[] = ((metaRows || []) as EventRow[])
    .filter((r) => r.slug && !/(^|-)(paquetes-vip|vip)(-|$)/.test(r.slug))
    .filter((r) => !isServiceRow(r))
    .map((r) => {
      const am = r.additional_metadata || {};
      const ev: any = evBySlug.get(r.slug) || {};
      return {
        slug: r.slug,
        isFestival: r.event_type === "festival",
        name: r.name || am.artist || r.slug,
        artist: am.artist || r.name || "",
        city: am.city || "",
        venue: am.venue || "",
        date: r.event_date,
        minPrice: am.hasPrice && am.minPrice ? Number(am.minPrice) : null,
        image: r.og_image,
        heroMobile: heroImageUrls(ev.image_standard_url, ev.image_large_url).mobileSrc,
        titleEs: r.og_title || `Entradas ${r.name}`,
        descEs: r.meta_description || "",
        soldOut: ev.sold_out === true || ev.seats_available === false,
        cancelled: ev.cancelled === true,
        address: ev.venue_address || null,
        country: countryCode(ev.venue_country),
        canonical: r.canonical_url && r.canonical_url.startsWith(BASE) ? r.canonical_url : null,
        createdAt: ev.created_at || null,
        id: ev.id != null ? String(ev.id) : null,
      };
    })
    .filter((e) => !e.cancelled)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const artists = await fetchAll((a, b) => supabase
    .from("mv_attractions")
    .select("attraction_name,attraction_slug,seo_title,meta_description,sample_image_url")
    .order("attraction_slug", { ascending: true })
    .range(a, b));
  // Textos propios de ciudad (Contenido): intro, dónde dormir y FAQ. Si la tabla falla, se sigue sin ellos.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cityContent = new Map<string, any>();
  try {
    const rows = await fetchAll((a, b) => supabase
      .from("tm_tbl_city_content")
      .select("city_slug,intro_text_es,intro_text_en,where_to_stay_es,where_to_stay_en,faq_es,faq_en")
      .order("city_slug", { ascending: true })
      .range(a, b));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of rows as any[]) if (r.city_slug) cityContent.set(r.city_slug, r);
  } catch (e) {
    console.warn("⚠️ Prerender: sin textos de ciudad", e);
  }
  const cities = await fetchAll((a, b) => supabase
    .from("mv_destinations_cards")
    .select("city_name,city_slug,seo_title,meta_description,sample_image_url,hotels_count")
    .order("city_slug", { ascending: true })
    .range(a, b));
  // Fichas editoriales de artista (tm_tbl_artist_content): texto + FAQ para Google
  const { data: contentRows } = await supabase
    .from("tm_tbl_artist_content")
    .select("artist_name,artist_slug,intro_text_es,intro_text_en,bio_short_es,bio_short_en,why_live_es,why_live_en,spain_history_es,spain_history_en,signature_songs_es,signature_songs_en,fun_fact_es,fun_fact_en,faq_es,faq_en,seo_title_es,seo_title_en,meta_description_es,meta_description_en")
    .limit(5000);
  const contentByKey = new Map<string, any>();
  for (const c of (contentRows || []) as any[]) {
    contentByKey.set(slugify(c.artist_name || ""), c);
    if (c.artist_slug) contentByKey.set(c.artist_slug, c);
  }
  // Gira europea (Contenido: tm_tbl_tour_content) + comparador de ciudades (BBDD: v_artist_tour_compare)
  const tourByKey = new Map<string, any>();
  const compareByKey = new Map<string, any[]>();
  try {
    const [{ data: tours }, { data: cmp }] = await Promise.all([
      (supabase as any).from("v_tour_content_live").select("*").limit(1000),
      (supabase as any)
        .from("v_artist_tour_compare")
        .select("artist_slug,artista,ciudad,ciudad_es,es_espana,primera_fecha,slug,entrada_min,hotel_mediana_1n,total_pp,puesto")
        .eq("tiene_espana", true)
        .gte("n_paises", 2)
        .order("puesto")
        .limit(5000),
    ]);
    for (const t of (tours || []) as any[]) if (t.artist_slug) tourByKey.set(t.artist_slug, t);
    for (const r of (cmp || []) as any[]) compareByKey.set(r.artist_slug, [...(compareByKey.get(r.artist_slug) || []), r]);
  } catch (e) {
    console.warn("⚠️ Prerender: sin giras europeas", e);
  }
  const artistSlugByName = new Map<string, string>();
  for (const a of (artists || []) as any[]) if (a.attraction_slug && a.attraction_name) artistSlugByName.set(slugify(a.attraction_name), a.attraction_slug);
  const citySlugByName = new Map<string, string>();
  for (const c of (cities || []) as any[]) if (c.city_slug && c.city_name) citySlugByName.set(slugify(c.city_name), c.city_slug);
  const artistSlugOf = (name: string) => artistSlugByName.get(slugify(name)) || slugify(name);
  const citySlugOf = (name: string) => citySlugByName.get(slugify(name)) || slugify(name);

  const byArtist = new Map<string, EventInfo[]>();
  const byCity = new Map<string, EventInfo[]>();
  // Los suplementos (suites, parking, Premium Packages, Vinyl Room…) tienen su ficha, pero no cuentan
  // en listados ni en "N fechas" (mismo patrón que los listados de la web: NON_CONCERT_PATTERN)
  const listed = events.filter((e) => !isNonConcert(e.name));
  for (const e of listed) {
    if (e.artist) {
      const k = slugify(e.artist);
      byArtist.set(k, [...(byArtist.get(k) || []), e]);
    }
    if (e.city) {
      const k = slugify(e.city);
      byCity.set(k, [...(byCity.get(k) || []), e]);
    }
  }

  let count = 0;
  const written = new Set<string>();
  const put = (path: string, html: string) => {
    if (written.has(path)) return;
    written.add(path);
    writePage(distDir, path, html);
    count++;
  };

  // ---------- Eventos ----------
  for (const e of events) {
    const year = e.date ? new Date(e.date).getFullYear() : "";
    const validDate = e.date && year && Number(year) < 2100;
    const others = (byArtist.get(slugify(e.artist)) || []).filter((o) => o.slug !== e.slug);
    const cityKey = citySlugOf(e.city);
    for (const lang of ["es", "en"] as Lang[]) {
      const t = T[lang];
      const date = fmtDate(e.date, lang);
      const ov = eventSeoOverride(e.slug, lang);
      const title = ov ? `${ov.title} | FEELOMOVE+` :
        lang === "es"
          ? e.titleEs
          : `${e.artist || e.name} Tickets ${e.city} ${validDate ? year : ""}${e.minPrice ? ` — From €${e.minPrice.toFixed(2)}` : ""}`.replace(/\s+/g, " ").trim();
      const description = ov ? ov.description :
        lang === "es"
          ? e.descEs
          : `Buy tickets for ${e.artist || e.name} in ${e.city}${date ? ` on ${date}` : ""}. ${e.venue}.${e.minPrice ? ` Tickets from €${e.minPrice.toFixed(2)}.` : ""} ${t.hotel}`.replace(/\s+/g, " ").trim();
      const jsonLd = validDate
        ? {
            "@context": "https://schema.org",
            "@type": e.isFestival ? "Festival" : "MusicEvent",
            name: lang === "es" ? `${e.artist || e.name} en ${e.city}` : `${e.artist || e.name} in ${e.city}`,
            startDate: e.date,
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            image: e.image ? [e.image] : undefined,
            description,
            location: {
              "@type": "Place",
              name: e.venue || e.city,
              address: {
                "@type": "PostalAddress",
                streetAddress: e.address || undefined,
                addressLocality: e.city,
                addressCountry: e.country,
              },
            },
            performer: e.artist ? { "@type": "MusicGroup", name: e.artist } : undefined,
            offers: e.minPrice
              ? {
                  "@type": "Offer",
                  price: e.minPrice,
                  priceCurrency: "EUR",
                  url: `${BASE}${eventPath(e, lang)}`,
                  availability: e.soldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
                }
              : undefined,
            organizer: { "@type": "Organization", name: "FEELOMOVE+", url: BASE },
          }
        : null;
      const travel = lang === "en" && e.id ? travelByEvent.get(e.id) : undefined;
      const travelFaqList = travel ? travelFaq(travel) : [];
      const travelHtml = travel
        ? `<h2>Coming from abroad?</h2>` +
          travelSections(travel).map((x) => `<h3>${esc(x.title)}</h3><p>${esc(x.text)}</p>`).join("") +
          (travelFaqList.length ? `<h3>Travel FAQ</h3>` + travelFaqList.map((f) => `<h4>${esc(f.q)}</h4><p>${esc(f.a)}</p>`).join("") : "")
        : "";
      const faqList = [...(ov ? ov.faq : []), ...travelFaqList];
      const travelLd = faqList.length ? { "@type": "FAQPage", mainEntity: travelFaqLd(faqList) } : null;
      const ovHtml = ov
        ? `<h2>${lang === "es" ? "Sobre el concierto" : "About the concert"}</h2><p>${esc(ov.intro)}</p>` +
          `<h2>${lang === "es" ? "Preguntas frecuentes" : "FAQ"}</h2>` + ov.faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")
        : "";
      const pageLd = travelLd
        ? { "@context": "https://schema.org", "@graph": [...(jsonLd ? [{ ...jsonLd, "@context": undefined }] : []), travelLd] }
        : jsonLd;
      const section = e.isFestival ? t.festivals : t.concerts;
      const sectionPath = lang === "en" ? (e.isFestival ? "/en/festivals" : "/en/tickets") : e.isFestival ? "/festivales" : "/conciertos";
      const artistPath = lang === "en" ? `/en/tickets/${artistSlugOf(e.artist)}` : `/conciertos/${artistSlugOf(e.artist)}`;
      const cityPath = lang === "en" ? `/en/destinations/${cityKey}` : `/destinos/${cityKey}`;
      const h1 =
        lang === "es"
          ? `Entradas ${esc(e.artist || e.name)} en ${esc(e.city)}`
          : `${esc(e.artist || e.name)} tickets in ${esc(e.city)}`;
      const body = box(
        `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> › <a href="${sectionPath}">${section}</a> › <a href="${artistPath}">${esc(e.artist)}</a></nav>` +
          `<h1>${h1}</h1>` +
          `<p>${date ? `${esc(date)} · ` : ""}${esc(e.venue)}${e.venue ? ", " : ""}<a href="${cityPath}">${esc(e.city)}</a></p>` +
          (e.soldOut ? `<p><strong>${t.soldOut}</strong></p>` : e.minPrice ? `<p><strong>${t.from} ${fmtPrice(e.minPrice, lang)}</strong></p>` : "") +
          `<p>${esc(description)}</p>` +
          ovHtml +
          travelHtml +
          (others.length ? `<h2>${t.otherDates} ${esc(e.artist)}</h2>${eventList(others, lang, 20)}` : "") +
          `<p><a href="${cityPath}">${t.allIn} ${esc(e.city)}</a></p>`,
      );
      put(
        eventPath(e, lang),
        renderPage(template, {
          pathEs: eventPath(e, "es"),
          pathEn: eventPath(e, "en"),
          lang,
          title,
          description,
          image: e.image,
          preloadMobileImage: e.heroMobile,
          ogType: "event",
          jsonLd: pageLd,
          bodyHtml: body,
          canonicalEs: e.canonical,
        }),
      );
    }
  }

  // ---------- Eventos ya celebrados con impresiones en Google ----------
  // Sin esto servían el index.html genérico en inglés. Igual que la ficha en el cliente (Producto):
  // noindex,follow, "Evento finalizado" y enlaces al artista y a sus próximas fechas, para que el
  // valor pase a la página del artista. Lista: vista an_v_gsc_past_event_slugs (BBDD, 90 días).
  let pastPages = 0;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pastSlugs = (await fetchAll<{ slug?: string }>((a, b) => (supabase as any).from("an_v_gsc_past_event_slugs").select("slug").order("slug").range(a, b), 5000))
      .map((r: { slug?: string }) => r.slug)
      .filter(Boolean) as string[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pastRows: any[] = [];
    for (let i = 0; i < pastSlugs.length; i += 100) {
      const { data, error } = await supabase
        .from("tm_tbl_events")
        .select("slug,name,event_type,event_date,venue_city,venue_name,primary_attraction_name")
        .in("slug", pastSlugs.slice(i, i + 100))
        .lt("event_date", nowIso);
      if (error) throw error;
      pastRows.push(...(data || []));
    }
    for (const r of pastRows) {
      const ev: EventInfo = {
        slug: r.slug, isFestival: r.event_type === "festival", name: r.name || r.slug, artist: r.primary_attraction_name || r.name || "",
        city: r.venue_city || "", venue: r.venue_name || "", date: r.event_date, minPrice: null, image: null, heroMobile: null, titleEs: "", descEs: "",
        soldOut: false, cancelled: false, address: null, country: "", canonical: null, createdAt: null, id: null,
      };
      const upcoming = byArtist.get(slugify(ev.artist)) || [];
      for (const lang of ["es", "en"] as Lang[]) {
        const t = T[lang];
        const date = fmtDate(ev.date, lang);
        const artistPath = lang === "en" ? `/en/tickets/${artistSlugOf(ev.artist)}` : `/conciertos/${artistSlugOf(ev.artist)}`;
        const city = cityLabel(ev.city, lang);
        const title =
          lang === "es"
            ? `${ev.artist} en ${city} (evento finalizado) – Próximas fechas | FEELOMOVE+`
            : `${ev.artist} in ${city} (past event) – Upcoming dates | FEELOMOVE+`;
        const description =
          lang === "es"
            ? `El concierto de ${ev.artist} en ${city}${date ? ` del ${date}` : ""} ya se celebró. ${upcoming.length ? `Mira sus ${upcoming.length} próximas fechas y reserva entradas + hotel.` : "Mira sus próximos conciertos en FEELOMOVE+."}`
            : `${ev.artist}'s concert in ${city}${date ? ` on ${date}` : ""} has already taken place. ${upcoming.length ? `See their ${upcoming.length} upcoming dates and book tickets + hotel.` : "See their upcoming concerts on FEELOMOVE+."}`;
        const body = box(
          `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> › <a href="${artistPath}">${esc(ev.artist)}</a></nav>` +
            `<h1>${esc(lang === "es" ? `${ev.artist} en ${city}` : `${ev.artist} in ${city}`)}</h1>` +
            `<p><strong>${lang === "es" ? "Evento finalizado" : "Event finished"}</strong>${date ? ` · ${esc(date)}` : ""}${ev.venue ? ` · ${esc(ev.venue)}` : ""}</p>` +
            `<p>${esc(description)}</p>` +
            (upcoming.length ? `<h2>${t.otherDates} ${esc(ev.artist)}</h2>${eventList(upcoming, lang, 20)}` : "") +
            `<p><a href="${artistPath}">${esc(lang === "es" ? `Todos los conciertos de ${ev.artist}` : `All ${ev.artist} concerts`)}</a></p>`,
        );
        put(
          eventPath(ev, lang),
          renderPage(template, {
            pathEs: eventPath(ev, "es"),
            pathEn: eventPath(ev, "en"),
            lang,
            title,
            description,
            robots: "noindex, follow",
            bodyHtml: body,
          }),
        );
        pastPages++;
      }
    }
  } catch (e) {
    console.warn("⚠️ Prerender: sin eventos pasados", e);
  }

  // ---------- Fichas solo de servicio: noindex, follow ----------
  // Antes salían como una ficha normal indexable (p. ej. jennifer-lopez-parking-ticket-prague, ya indexada).
  let servicePages = 0;
  for (const r of serviceRows) {
    const am = (r as any).additional_metadata || {};
    const ev: EventInfo = {
      slug: r.slug, isFestival: r.event_type === "festival", name: r.name || r.slug, artist: am.artist || "",
      city: am.city || "", venue: am.venue || "", date: r.event_date, minPrice: null, image: null, heroMobile: null,
      titleEs: r.og_title || r.name || r.slug, descEs: r.meta_description || "", soldOut: false, cancelled: false,
      address: null, country: "", canonical: null, createdAt: null, id: null,
    };
    for (const lang of ["es", "en"] as Lang[]) {
      const t = T[lang];
      const date = fmtDate(ev.date, lang);
      const artistPath = ev.artist ? (lang === "en" ? `/en/tickets/${artistSlugOf(ev.artist)}` : `/conciertos/${artistSlugOf(ev.artist)}`) : null;
      const title = `${ev.name}${date ? ` · ${date}` : ""} | FEELOMOVE+`;
      const description =
        lang === "es"
          ? `Servicio adicional para ${ev.artist || ev.name}${ev.city ? ` en ${cityLabel(ev.city, "es")}` : ""}. No incluye entrada al concierto.`
          : `Add-on service for ${ev.artist || ev.name}${ev.city ? ` in ${ev.city}` : ""}. Concert ticket not included.`;
      const body = box(
        `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a>${artistPath ? ` › <a href="${artistPath}">${esc(ev.artist)}</a>` : ""}</nav>` +
          `<h1>${esc(ev.name)}</h1>` +
          `<p>${esc(description)}</p>` +
          (artistPath ? `<p><a href="${artistPath}">${esc(lang === "es" ? `Entradas de ${ev.artist}` : `${ev.artist} tickets`)}</a></p>` : ""),
      );
      put(
        eventPath(ev, lang),
        renderPage(template, { pathEs: eventPath(ev, "es"), pathEn: eventPath(ev, "en"), lang, title, description, robots: "noindex, follow", bodyHtml: body }),
      );
      servicePages++;
    }
  }

  // ---------- Artistas ----------
  for (const a of (artists || []) as any[]) {
    if (!a.attraction_slug) continue;
    const list = byArtist.get(slugify(a.attraction_name || "")) || byArtist.get(a.attraction_slug) || [];
    if (!list.length) continue; // solo artistas con fechas futuras
    const cities = [...new Set(list.map((e) => e.city).filter(Boolean))];
    const minPrice = Math.min(...list.map((e) => e.minPrice || Infinity));
    for (const lang of ["es", "en"] as Lang[]) {
      const t = T[lang];
      const years = [...new Set(list.map((e) => new Date(String(e.date)).getFullYear()).filter((y) => y < 2100))].sort();
      const year = years.length > 1 ? `${years[0]}-${years[years.length - 1]}` : String(years[0] ?? new Date().getFullYear());
      const ac = contentByKey.get(slugify(a.attraction_name || "")) || contentByKey.get(a.attraction_slug) || null;
      const L = (k: string): string => (ac && typeof ac[`${k}_${lang}`] === "string" ? ac[`${k}_${lang}`].trim() : "");
      const faq: { q: string; a: string }[] = ac && Array.isArray(ac[`faq_${lang}`]) ? ac[`faq_${lang}`].filter((f: any) => f?.q && f?.a) : [];
      // Mismo formato que ArtistaDetalle (el título que ve Google tras ejecutar JS): la gira y las fechas,
      // que es lo que busca quien teclea solo el nombre del artista
      const tourYear = (() => { const ys = list.map((e) => new Date(String(e.date)).getFullYear()).filter((y) => y < 2100); return ys.length ? Math.max(...ys) : new Date().getFullYear(); })();
      const defaultTitle =
        lang === "es"
          ? `${a.attraction_name}: gira ${tourYear}, fechas y entradas`
          : `${a.attraction_name} Tour ${tourYear}: Dates & Tickets`;
      const title = L("seo_title") || defaultTitle;
      const defaultDescription =
        lang === "es"
          ? `Entradas para ${a.attraction_name}: ${list.length} fechas en ${cities.slice(0, 4).map((c) => cityLabel(c, "es")).join(", ")}${isFinite(minPrice) ? ` desde ${Math.round(minPrice)} €` : ""}. ${t.hotel}`
          : `${a.attraction_name} tickets: ${list.length} dates in ${cities.slice(0, 4).join(", ")}${isFinite(minPrice) ? ` from €${Math.round(minPrice)}` : ""}. ${t.hotel}`;
      const tour = tourByKey.get(a.attraction_slug) || tourByKey.get(slugify(a.attraction_name || "")) || null;
      const TL = (k: string): string =>
        k === "comparativa" && comparativaIsStale(tour)
          ? NEUTRAL_COMPARATIVA[lang as "es" | "en"]
          : tour && typeof tour[`${k}_${lang}`] === "string" ? tour[`${k}_${lang}`].trim() : "";
      const tourFaqList: { q: string; a: string }[] = tour && Array.isArray(tour[`faq_${lang}`]) ? tour[`faq_${lang}`].filter((f: any) => f?.q && f?.a) : [];
      const cmpRows = (compareByKey.get(a.attraction_slug) || compareByKey.get(slugify(a.attraction_name || "")) || [])
        .filter((r: any) => Number(r.total_pp) > 0)
        .sort((x: any, y: any) => Number(x.total_pp) - Number(y.total_pp));
      const description = L("meta_description") || TL("meta_description") || defaultDescription;
      const h2 = (es: string, en: string) => `<h2>${lang === "es" ? es : en}</h2>`;
      const para = (txt: string) => txt.split(/\n{2,}/).map((x) => `<p>${esc(x.trim())}</p>`).join("");
      const rich = ac
        ? (L("intro_text") ? para(L("intro_text")) : "") +
          (L("bio_short") ? h2(`Sobre ${esc(a.attraction_name)}`, `About ${esc(a.attraction_name)}`) + para(L("bio_short")) : "") +
          (L("why_live") ? h2(`Por qué ver a ${esc(a.attraction_name)} en directo`, `Why see ${esc(a.attraction_name)} live`) + para(L("why_live")) : "") +
          (L("spain_history") ? h2(`${esc(a.attraction_name)} en España`, `${esc(a.attraction_name)} in Spain`) + para(L("spain_history")) : "") +
          (L("signature_songs") ? h2("Canciones imprescindibles", "Signature songs") + para(L("signature_songs")) : "") +
          (L("fun_fact") ? h2("Curiosidad", "Fun fact") + para(L("fun_fact")) : "") +
          (faq.length
            ? h2("Preguntas frecuentes", "Frequently asked questions") +
              faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")
            : "")
        : "";
      const eur = (n: any) => (lang === "es" ? `${Math.round(Number(n))} €` : `€${Math.round(Number(n))}`);
      const tourHtml =
        tour && cmpRows.length >= 2
          ? `<h2>${esc(TL("seo_title"))}</h2>` +
            (TL("intro") ? para(TL("intro")) : "") +
            `<p>${lang === "es" ? "Entrada + 1 noche de hotel, por persona (2 personas), sin transporte" : "Ticket + 1 hotel night, per person (2 people), travel not included"}:</p><ul>` +
            cmpRows
              .map((r: any) => {
                const city = lang === "es" ? r.ciudad_es || r.ciudad : r.ciudad;
                const href = lang === "es" ? `/conciertos/${r.slug}` : `/en/tickets/${r.slug}`;
                return `<li><a href="${href}">${esc(city)}</a> (${esc(new Date(r.primera_fecha).toLocaleDateString(lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" }).replace(/\./g, ""))}): ${eur(r.total_pp)} · ${lang === "es" ? "entrada desde" : "ticket from"} ${eur(r.entrada_min)} · ${lang === "es" ? "habitación" : "room"} ${eur(r.hotel_mediana_1n)}</li>`;
              })
              .join("") +
            `</ul>` +
            (TL("comparativa") ? para(TL("comparativa")) : "") +
            (tourFaqList.length
              ? h2("Preguntas frecuentes sobre la gira", "Tour FAQ") + tourFaqList.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")
              : "")
          : "";
      const seenQ = new Set<string>();
      const allFaq = [...faq, ...(tourHtml ? tourFaqList : [])].filter((f) => {
        const k = f.q.trim().toLowerCase();
        if (seenQ.has(k)) return false;
        seenQ.add(k);
        return true;
      });
      const pathEs = `/conciertos/${a.attraction_slug}`;
      const pathEn = `/en/tickets/${a.attraction_slug}`;
      if (written.has(lang === "es" ? pathEs : pathEn)) continue; // un evento con el mismo slug manda
      const body = box(
        `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> › <a href="${lang === "en" ? "/en/artists" : "/artistas"}">${lang === "en" ? "Artists" : "Artistas"}</a></nav>` +
          `<h1>${lang === "es" ? `Conciertos de ${esc(a.attraction_name)}` : `${esc(a.attraction_name)} concerts`}</h1>` +
          `<p>${esc(description)}</p>` +
          tourHtml +
          eventList(list, lang, 100) +
          rich,
      );
      const musicGroup = {
        "@type": "MusicGroup",
        name: a.attraction_name,
        url: `${BASE}${lang === "es" ? pathEs : pathEn}`,
      };
      put(
        lang === "es" ? pathEs : pathEn,
        renderPage(template, {
          pathEs,
          pathEn,
          lang,
          title,
          description,
          image: a.sample_image_url,
          jsonLd: allFaq.length
            ? {
                "@context": "https://schema.org",
                "@graph": [
                  musicGroup,
                  {
                    "@type": "FAQPage",
                    mainEntity: allFaq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
                  },
                ],
              }
            : { "@context": "https://schema.org", ...musicGroup },
          bodyHtml: body,
        }),
      );
    }
  }

  // ---------- Ciudades ----------
  let monthPages = 0;
  // Mes en el idioma equivocado (/en/destinations/x/marzo-2027, /destinos/x/march-2027): Google los tiene
  // indexados y servían la portada genérica. Se redirigen al final, con las demás redirecciones.
  const monthLangAlias: [string, string][] = [];
  for (const c of (cities || []) as any[]) {
    if (!c.city_slug) continue;
    const list = byCity.get(slugify(c.city_name || "")) || byCity.get(c.city_slug) || [];
    if (!list.length) continue;

    // Eventos por mes; los meses con suficientes eventos tienen página propia (/destinos/madrid/enero-2027)
    const byMonth = new Map<string, EventInfo[]>();
    for (const e of list) {
      const k = monthKeyOf(e.date);
      if (k) byMonth.set(k, [...(byMonth.get(k) || []), e]);
    }
    const monthKeys = [...byMonth.keys()].filter((k) => byMonth.get(k)!.length >= CITY_MONTH_MIN_EVENTS).sort();
    const monthNav = (lang: Lang, current?: string) =>
      monthKeys.length
        ? `<h2>${lang === "es" ? `Conciertos en ${esc(cityLabel(c.city_name, lang))} por meses` : `Concerts in ${esc(cityLabel(c.city_name, lang))} by month`}</h2><ul>` +
          monthKeys
            .filter((k) => k !== current)
            .map((k) => `<li><a href="${cityMonthPath(c.city_slug, k, lang)}">${esc(lang === "es" ? `Conciertos en ${cityLabel(c.city_name, lang)} en ${monthLabel(k, lang)}` : `Concerts in ${cityLabel(c.city_name, lang)} in ${monthLabel(k, lang)}`)}</a> (${byMonth.get(k)!.length})</li>`)
            .join("") +
          `</ul>`
        : "";

    for (const k of monthKeys) {
      const mList = byMonth.get(k)!;
      const names = [...new Set(mList.map((e) => e.artist || e.name).filter(Boolean))];
      const minP = Math.min(...mList.map((e) => e.minPrice || Infinity));
      const pathEs = cityMonthPath(c.city_slug, k, "es");
      const pathEn = cityMonthPath(c.city_slug, k, "en");
      monthLangAlias.push([`/en/destinations/${c.city_slug}/${monthSlug(k, "es")}`, pathEn], [`/destinos/${c.city_slug}/${monthSlug(k, "en")}`, pathEs]);
      for (const lang of ["es", "en"] as Lang[]) {
        const t = T[lang];
        const label = monthLabel(k, lang);
        const title =
          lang === "es"
            ? `Conciertos en ${cityLabel(c.city_name, lang)} en ${label} – Entradas + hotel | FEELOMOVE+`
            : `Concerts in ${cityLabel(c.city_name, lang)} in ${label} – Tickets + Hotel | FEELOMOVE+`;
        const top = names.slice(0, 4).join(", ");
        const description =
          lang === "es"
            ? `${mList.length} conciertos y festivales en ${cityLabel(c.city_name, lang)} en ${label}: ${top}${names.length > 4 ? " y más" : ""}.${isFinite(minP) ? ` Entradas desde ${Math.round(minP)} €.` : ""} ${t.hotel}`
            : `${mList.length} concerts and festivals in ${cityLabel(c.city_name, lang)} in ${label}: ${top}${names.length > 4 ? " and more" : ""}.${isFinite(minP) ? ` Tickets from €${Math.round(minP)}.` : ""} ${t.hotel}`;
        const cityPath = lang === "en" ? `/en/destinations/${c.city_slug}` : `/destinos/${c.city_slug}`;
        const body = box(
          `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> › <a href="${lang === "en" ? "/en/destinations" : "/destinos"}">${t.destinations}</a> › <a href="${cityPath}">${esc(cityLabel(c.city_name, lang))}</a></nav>` +
            `<h1>${lang === "es" ? `Conciertos en ${esc(cityLabel(c.city_name, lang))} en ${esc(label)}` : `Concerts in ${esc(cityLabel(c.city_name, lang))} in ${esc(label)}`}</h1>` +
            `<p>${esc(description)}</p>` +
            eventList(mList, lang, 200) +
            `<p><a href="${cityPath}">${t.allIn} ${esc(cityLabel(c.city_name, lang))}</a></p>` +
            monthNav(lang, k),
        );
        const jsonLd = {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: lang === "es" ? `Conciertos en ${cityLabel(c.city_name, lang)} en ${label}` : `Concerts in ${cityLabel(c.city_name, lang)} in ${label}`,
          numberOfItems: mList.length,
          itemListElement: mList.slice(0, 30).map((e, i) => ({ "@type": "ListItem", position: i + 1, url: `${BASE}${eventPath(e, lang)}`, name: e.artist || e.name })),
        };
        put(
          lang === "es" ? pathEs : pathEn,
          renderPage(template, { pathEs, pathEn, lang, title, description, image: mList.find((e) => e.image)?.image || c.sample_image_url, jsonLd, bodyHtml: body }),
        );
        monthPages++;
      }
    }

    for (const lang of ["es", "en"] as Lang[]) {
      const t = T[lang];
      // "Conciertos en Sevilla 2026-2027": la búsqueda real es "conciertos (en) <ciudad> (<año>)"
      const yearsLabel = (() => { const ys = [...new Set(list.map((e) => new Date(String(e.date)).getFullYear()).filter((y) => y < 2100))].sort(); return ys.length > 1 ? `${ys[0]}-${ys[ys.length - 1]}` : String(ys[0] ?? new Date().getFullYear()); })();
      const title =
        lang === "es"
          ? `Conciertos en ${cityLabel(c.city_name, lang)} ${yearsLabel} – Entradas + hotel`
          : `Concerts in ${cityLabel(c.city_name, lang)} ${yearsLabel} – Tickets + Hotel`;
      const content = cityContent.get(c.city_slug);
      const intro: string = content?.[`intro_text_${lang}`] || "";
      const stay: string = content?.[`where_to_stay_${lang}`] || "";
      const faq: Array<{ q: string; a: string }> = Array.isArray(content?.[`faq_${lang}`]) ? content[`faq_${lang}`].filter((f: { q?: string; a?: string }) => f?.q && f?.a) : [];
      const description =
        lang === "es"
          ? `${list.length} conciertos y festivales en ${cityLabel(c.city_name, lang)}. ${t.hotel}`
          : `${list.length} upcoming concerts and festivals in ${cityLabel(c.city_name, lang)}. ${t.hotel}`;
      const pathEs = `/destinos/${c.city_slug}`;
      const pathEn = `/en/destinations/${c.city_slug}`;
      const body = box(
        `<nav aria-label="breadcrumb"><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> › <a href="${lang === "en" ? "/en/destinations" : "/destinos"}">${t.destinations}</a></nav>` +
          `<h1>${lang === "es" ? `Conciertos y festivales en ${esc(cityLabel(c.city_name, lang))}` : `Concerts and festivals in ${esc(cityLabel(c.city_name, lang))}`}</h1>` +
          `<p>${esc(description)}</p>` +
          (intro
            ? `<p>${esc(intro)}</p>`
            : `<p>${esc(lang === "es"
                ? `Compra tus entradas para conciertos y festivales en ${cityLabel(c.city_name, lang)} y reserva hotel cerca del recinto en el mismo sitio, para disfrutar de la noche sin preocuparte por la vuelta.`
                : `Buy tickets for concerts and festivals in ${cityLabel(c.city_name, lang)} and book a hotel near the venue in the same place, so you can enjoy the night without worrying about getting home.`)}</p>`) +
          monthNav(lang) +
          justAnnouncedHtml(list, lang, lang === "es" ? `Recién anunciados en ${cityLabel(c.city_name, lang)}` : `Just announced in ${cityLabel(c.city_name, lang)}`, 8) +
          `<h2>${t.upcoming}</h2>` +
          eventList(list, lang, 150) +
          (stay ? `<h2>${lang === "es" ? `Dónde dormir para un concierto en ${esc(cityLabel(c.city_name, lang))}` : `Where to stay for a concert in ${esc(cityLabel(c.city_name, lang))}`}</h2><p>${esc(stay)}</p>` : "") +
          (faq.length
            ? `<h2>${lang === "es" ? "Preguntas frecuentes" : "Frequently asked questions"}</h2>` +
              faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")
            : ""),
      );
      const faqLd = faq.length >= 2
        ? {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }
        : null;
      put(
        lang === "es" ? pathEs : pathEn,
        renderPage(template, { pathEs, pathEn, lang, title, description, image: c.sample_image_url, jsonLd: faqLd, bodyHtml: body }),
      );
    }
  }

  // ---------- Dónde dormir: eventos que no vende Ticketmaster ----------
  // ext_events (anon solo lee publicado=true) + textos + hoteles. Enlace a quien vende las entradas.
  let extEvents: ExtEvent[] = [];
  let extPages = 0;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sb = supabase as any;
    const { data: evs, error } = await sb.from("ext_events").select("*").eq("publicado", true).gte("fecha_fin", nowIso.slice(0, 10)).order("fecha_inicio");
    if (error) throw error;
    extEvents = (evs || []) as ExtEvent[];
    if (extEvents.length) {
      const [{ data: cont }, { data: hots }] = await Promise.all([
        sb.from("ext_event_content").select("*").in("slug", extEvents.map((e) => e.slug)),
        sb.from("ext_event_hotels").select("*").in("ext_event_id", extEvents.map((e) => e.id)).order("orden").limit(2000),
      ]);
      const contentBy = new Map<string, ExtEventContent>(((cont || []) as ExtEventContent[]).map((c) => [c.slug, c]));
      for (const e of extEvents) {
        const c = contentBy.get(e.slug) || null;
        const hotels = sortByDistance(((hots || []) as ExtEventHotel[]).filter((h) => h.ext_event_id === e.id)).slice(0, 15);
        for (const lang of ["es", "en"] as Lang[]) {
          const es = lang === "es";
          const title = `${pick(c, "seo_title", lang) || e.nombre} | FEELOMOVE+`;
          const description = pick(c, "meta_description", lang) || e.nombre;
          const host = saleHost(e.enlace_venta);
          const sectionPath = es ? (e.tipo === "festival" ? "/festivales" : "/conciertos") : e.tipo === "festival" ? "/en/festivals" : "/en/tickets";
          const P = (text: string) => paragraphs(text).map((x) => `<p>${esc(x)}</p>`).join("");
          const hotelItems = hotels
            .map((h) => {
              const price = hotelNightPrice(h);
              const dist = h.distance_km != null ? ` · ${Number(h.distance_km).toLocaleString(es ? "es-ES" : "en-GB", { maximumFractionDigits: 1 })} km` : "";
              const rating = h.rating != null ? ` · ${Number(h.rating).toLocaleString(es ? "es-ES" : "en-GB", { maximumFractionDigits: 1 })}/10` : "";
              return `<li>${esc(h.name)}${h.city ? ` (${esc(h.city)})` : ""}${dist}${rating}${price ? ` · ${fmtPrice(price, lang)} ${es ? "por noche" : "per night"}` : ""}</li>`;
            })
            .join("");
          const faq = pickFaq(c, lang);
          const body = box(
            `<nav aria-label="breadcrumb"><a href="${es ? "/" : "/en"}">${T[lang].home}</a> › <a href="${sectionPath}">${e.tipo === "festival" ? T[lang].festivals : T[lang].concerts}</a></nav>` +
              `<h1>${esc(pick(c, "seo_title", lang) || e.nombre)}</h1>` +
              `<p>${esc(dateRange(e.fecha_inicio, e.fecha_fin, lang))}${e.recinto ? ` · ${esc(e.recinto)}` : ""} · ${esc(e.ciudad)}</p>` +
              (e.enlace_venta
                ? `<p>${es ? "Las entradas de este evento no se venden en feelomove+." : "Tickets for this event are not sold on feelomove+."} <a href="${esc(e.enlace_venta)}" rel="nofollow noopener">${es ? "Comprar entradas" : "Buy tickets"}${host ? ` (${esc(host)})` : ""}</a></p>`
                : "") +
              P(pick(c, "intro", lang)) +
              (hotelItems ? `<h2>${es ? "Hoteles cerca" : "Hotels nearby"}</h2><ul>${hotelItems}</ul>` : "") +
              (pick(c, "donde_dormir", lang) ? `<h2>${es ? "Dónde dormir" : "Where to stay"}</h2>${P(pick(c, "donde_dormir", lang))}` : "") +
              (pick(c, "como_llegar", lang) ? `<h2>${es ? "Cómo llegar" : "Getting there"}</h2>${P(pick(c, "como_llegar", lang))}` : "") +
              (faq.length ? `<h2>${es ? "Preguntas frecuentes" : "FAQ"}</h2>` + faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("") : ""),
          );
          put(
            extEventPath(e.slug, lang),
            renderPage(template, {
              pathEs: extEventPath(e.slug, "es"),
              pathEn: extEventPath(e.slug, "en"),
              lang,
              title,
              description,
              image: hotels[0]?.main_photo || null,
              jsonLd: extEventJsonLd(e, c, lang, BASE),
              bodyHtml: body,
            }),
          );
          extPages++;
        }
      }
    }
  } catch (e) {
    console.warn("⚠️ Prerender: sin páginas de dónde dormir", e);
  }
  const extLinks = (lang: Lang, festival: boolean) => {
    const list = extEvents.filter((e) => (e.tipo === "festival") === festival);
    if (!list.length) return "";
    const head = lang === "es" ? (festival ? "Dónde dormir en otros festivales" : "Dónde dormir en otros conciertos") : festival ? "Where to stay for other festivals" : "Where to stay for other concerts";
    return `<h2>${head}</h2><ul>${list.map((e) => `<li><a href="${extEventPath(e.slug, lang)}">${esc(e.nombre)} · ${esc(e.ciudad)} · ${esc(dateRange(e.fecha_inicio, e.fecha_fin, lang))}</a></li>`).join("")}</ul>`;
  };

  // ---------- Salen a la venta (radar de preventas, vista v_radar_preventas) ----------
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: pre, error } = await (supabase as any).from("v_radar_preventas").select("*").order("sale_a_la_venta").limit(300);
    if (error) throw error;
    const rows = (pre || []) as PresaleRow[];
    for (const lang of ["es", "en"] as Lang[]) {
      const es = lang === "es";
      const li = (spain: boolean) =>
        groupPresales(rows, { spain })
          .map((g) => {
            const href = eventHref(g.stops[0]?.slug ?? null, lang);
            const name = href ? `<a href="${href}">${esc(g.artist)}</a>` : esc(g.artist);
            return `<li>${name} · ${esc(stopsText(g.stops, lang))} · ${esc(saleLabel(g.saleAt, lang).label)}${g.minPrice ? ` · ${T[lang].from} ${fmtPrice(g.minPrice, lang)}` : ""}</li>`;
          })
          .join("");
      const sp = li(true);
      const eu = li(false);
      const title = es ? "Conciertos que salen a la venta esta semana – Fechas de preventa | FEELOMOVE+" : "Concerts going on sale this week – Presale dates | FEELOMOVE+";
      const description = es
        ? "Las entradas de conciertos que salen a la venta en los próximos días en España y Europa: día y hora de la venta, fechas y precio desde."
        : "Concert tickets going on sale in the next few days in Spain and Europe: sale day and time, show dates and prices from.";
      const body = box(
        `<h1>${es ? "Salen a la venta" : "On sale soon"}</h1><p>${esc(description)}</p>` +
          (sp ? `<h2>${es ? "En España" : "In Spain"}</h2><ul>${sp}</ul>` : "") +
          (eu ? `<h2>${es ? "En Europa" : "In Europe"}</h2><ul>${eu}</ul>` : "") +
          (COMPLIANCE.newsletterEnabled ? `<p><a href="${es ? "/newsletter" : "/en/newsletter"}">${es ? "Avísame de las próximas ventas" : "Tell me about upcoming sales"}</a></p>` : ""),
      );
      put(PRESALES_PATH[lang], renderPage(template, { pathEs: PRESALES_PATH.es, pathEn: PRESALES_PATH.en, lang, title, description, bodyHtml: body }));
    }
  } catch (e) {
    console.warn("⚠️ Prerender: sin página de preventas", e);
  }

  // ---------- Festivals in Spain (solo EN) ----------
  try {
    const cards = await fetchFestivalCards(supabase);
    const items = cards
      .map(
        (c) =>
          `<li><h2><a href="${c.href}">${esc(c.name)}</a></h2><p>${esc(festivalDates(c.start, c.end))} · ${esc(c.city)} · ${esc(c.genre)}</p><p>Nearest airport: ${esc(c.airport)}</p>${c.hotelFrom ? `<p>Hotels from ${fmtPrice(c.hotelFrom, "en")} a night</p>` : ""}</li>`,
      )
      .join("");
    const faq = FESTIVALS_SPAIN_FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("");
    const body = box(
      `<nav><a href="/en">Home</a> · <a href="/en/festivals">Festivals</a></nav>` +
        `<h1>${esc(FESTIVALS_SPAIN_SEO.h1)}</h1><p>${esc(FESTIVALS_SPAIN_INTRO)}</p><ul>${items}</ul>` +
        `<h2>Frequently asked questions</h2>${faq}`,
    );
    put(
      FESTIVALS_SPAIN_PATH,
      renderPage(template, {
        pathEs: FESTIVALS_SPAIN_PATH,
        pathEn: FESTIVALS_SPAIN_PATH,
        lang: "en",
        enOnly: true,
        title: FESTIVALS_SPAIN_SEO.title,
        description: FESTIVALS_SPAIN_SEO.description,
        jsonLd: cards.length ? (festivalsSpainJsonLd(cards, BASE) as Record<string, unknown>) : null,
        bodyHtml: body,
      }),
    );
  } catch (e) {
    console.warn("⚠️ Prerender: sin Festivals in Spain", e);
  }

  // ---------- Listados principales ----------
  const concerts = listed.filter((e) => !e.isFestival);
  const fests = listed.filter((e) => e.isFestival);
  // Años de las fechas reales (no un año fijo): "2026-2027"
  const yearsOf = (list: EventInfo[]) => {
    const ys = [...new Set(list.map((e) => new Date(String(e.date)).getFullYear()).filter((y) => y < 2100))].sort();
    return ys.length > 1 ? `${ys[0]}-${ys[ys.length - 1]}` : String(ys[0] ?? new Date().getFullYear());
  };
  const yc = yearsOf(concerts);
  const yf = yearsOf(fests);
  const hubs: Array<[string, string, Lang, string, string, EventInfo[]]> = [
    ["/conciertos", "/en/tickets", "es", `Entradas para conciertos en España y Europa ${yc} – Entradas + hotel | FEELOMOVE+`, `${concerts.length} próximos conciertos en España y Europa. ${T.es.hotel}`, concerts],
    ["/conciertos", "/en/tickets", "en", `Concert Tickets in Spain and Europe ${yc} – Tickets + Hotel | FEELOMOVE+`, `${concerts.length} upcoming concerts in Spain and Europe. ${T.en.hotel}`, concerts],
    ["/festivales", "/en/festivals", "es", `Festivales de música en España y Europa ${yf} – Entradas + hotel | FEELOMOVE+`, `${fests.length} festivales de música en España y Europa. ${T.es.hotel}`, fests],
    ["/festivales", "/en/festivals", "en", `Music Festivals in Spain and Europe ${yf} – Tickets + Hotel | FEELOMOVE+`, `${fests.length} music festivals in Spain and Europe. ${T.en.hotel}`, fests],
  ];
  for (const [pathEs, pathEn, lang, title, description, list] of hubs) {
    const body = box(
      `<h1>${esc(title.split(" – ")[0])}</h1><p>${esc(description)}</p>` + eventList(list, lang, 500) + extLinks(lang, pathEs === "/festivales") +
        (lang === "en" && pathEs === "/festivales" ? `<p><a href="${FESTIVALS_SPAIN_PATH}">${esc(FESTIVALS_SPAIN_SEO.h1)}</a></p>` : ""),
    );
    put(lang === "es" ? pathEs : pathEn, renderPage(template, { pathEs, pathEn, lang, title, description, bodyHtml: body }));
  }

  // ---------- Páginas fijas del sitemap (artistas, destinos, entrada+hotel, about, home EN) ----------
  // Sin esto servían el index.html genérico sin canónica y Google las marcaba como
  // "Duplicada: el usuario no ha indicado ninguna versión canónica".
  const artistLinks = ((artists || []) as any[])
    .map((a) => ({ a, n: (byArtist.get(slugify(a.attraction_name || "")) || byArtist.get(a.attraction_slug) || []).length }))
    .filter((x) => x.a.attraction_slug && x.n > 0)
    .sort((x, y) => y.n - x.n);
  const cityLinks = ((cities || []) as any[])
    .map((c) => ({ c, n: (byCity.get(slugify(c.city_name || "")) || byCity.get(c.city_slug) || []).length }))
    .filter((x) => x.c.city_slug && x.n > 0)
    .sort((x, y) => y.n - x.n);
  const artistUl = (lang: Lang, limit: number) =>
    `<ul>${artistLinks.slice(0, limit).map(({ a, n }) => `<li><a href="${lang === "en" ? "/en/tickets" : "/conciertos"}/${a.attraction_slug}">${esc(a.attraction_name)}</a> (${n})</li>`).join("")}</ul>`;
  const cityUl = (lang: Lang, limit: number) =>
    `<ul>${cityLinks.slice(0, limit).map(({ c, n }) => `<li><a href="${lang === "en" ? "/en/destinations" : "/destinos"}/${c.city_slug}">${esc(cityLabel(c.city_name, lang))}</a> (${n})</li>`).join("")}</ul>`;
  const fixed: Array<[string, string, Lang, string, string, string]> = [
    ["/artistas", "/en/artists", "es", "Artistas en concierto en España y Europa – Entradas + hotel | FEELOMOVE+", `${artistLinks.length} artistas con próximos conciertos en España y Europa. ${T.es.hotel}`, artistUl("es", 400)],
    ["/artistas", "/en/artists", "en", "Artists on Tour in Spain and Europe – Tickets + Hotel | FEELOMOVE+", `${artistLinks.length} artists with upcoming concerts in Spain and Europe. ${T.en.hotel}`, artistUl("en", 400)],
    ["/destinos", "/en/destinations", "es", "Destinos: conciertos y festivales por ciudad – Entradas + hotel | FEELOMOVE+", `Conciertos y festivales en ${cityLinks.length} ciudades de España y Europa. ${T.es.hotel}`, cityUl("es", 400)],
    ["/destinos", "/en/destinations", "en", "Destinations: Concerts and Festivals by City – Tickets + Hotel | FEELOMOVE+", `Concerts and festivals in ${cityLinks.length} cities in Spain and Europe. ${T.en.hotel}`, cityUl("en", 400)],
    ["/about", "/en/about", "es", "Quiénes somos – FEELOMOVE+", "FEELOMOVE+ reúne entradas para conciertos y festivales en España y Europa y hoteles cerca del recinto, para que solo pienses en disfrutar.", ""],
    ["/about", "/en/about", "en", "About us – FEELOMOVE+", "FEELOMOVE+ brings together concert and festival tickets in Spain and Europe with hotels near the venue, so you only have to enjoy the show.", ""],
    ["/", "/en", "en", "FEELOMOVE+ | Concert & Festival Tickets + Hotels in Spain and Europe", `${listed.length} upcoming concerts and festivals in Spain and Europe. ${T.en.hotel}`, justAnnouncedHtml(listed, "en", "Just announced") + `<p><a href="${FESTIVALS_SPAIN_PATH}">${esc(FESTIVALS_SPAIN_SEO.h1)}</a></p><h2>${T.en.upcoming}</h2>` + eventList(listed, "en", 100)],
  ];
  for (const [pathEs, pathEn, lang, title, description, extra] of fixed) {
    const t = T[lang];
    const body = box(
      `<nav><a href="${lang === "en" ? "/en" : "/"}">${t.home}</a> · <a href="${lang === "en" ? "/en/tickets" : "/conciertos"}">${t.concerts}</a> · <a href="${lang === "en" ? "/en/festivals" : "/festivales"}">${t.festivals}</a> · <a href="${lang === "en" ? "/en/destinations" : "/destinos"}">${t.destinations}</a></nav>` +
        `<h1>${esc(title.split(" – ")[0].split(" | ")[0])}</h1><p>${esc(description)}</p>` +
        extra,
    );
    put(lang === "es" ? pathEs : pathEn, renderPage(template, { pathEs, pathEn, lang, title, description, bodyHtml: body }));
  }

  // ---------- Redirecciones estáticas ----------
  // El hosting no hace 301: sin esto, /artista/x y /conciertos/<festival> servían la página
  // genérica en inglés sin canónica (Search Console: soft 404 y duplicadas). Una página mínima con
  // canónica + meta refresh 0 es lo que Google trata como redirección permanente.
  // Va al final: put() no pisa ninguna página real ya escrita.
  let redirects = 0;
  const redirect = (path: string, target: string) => {
    if (written.has(path) || path === target) return;
    const url = `${BASE}${target}`;
    put(
      path,
      `<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>FEELOMOVE+</title>` +
        `<link rel="canonical" href="${esc(url)}"><meta http-equiv="refresh" content="0;url=${esc(target)}">` +
        `<script>location.replace(${JSON.stringify(target)}+location.search+location.hash)</script>` +
        `</head><body><a href="${esc(target)}">${esc(url)}</a></body></html>`,
    );
    redirects++;
  };
  // Direcciones antiguas de artista
  for (const a of (artists || []) as any[]) {
    if (a.attraction_slug && written.has(`/conciertos/${a.attraction_slug}`)) redirect(`/artista/${a.attraction_slug}`, `/conciertos/${a.attraction_slug}`);
  }
  // URL antiguas con impresiones (lib/eventSeoOverrides), solo si la ficha de destino existe
  for (const [from, to] of Object.entries(EXTRA_REDIRECTS)) if (written.has(to)) redirect(from, to);
  for (const [from, to] of monthLangAlias) if (written.has(to)) redirect(from, to);
  // Página "Entrada + hotel" retirada (16/12/2026, decisión de Alex: sin búsquedas ni clics)
  redirect("/entrada-y-hotel", "/conciertos");
  redirect("/en/ticket-and-hotel", "/en/tickets");
  // Evento en la sección equivocada (concierto bajo /festivales o festival bajo /conciertos)
  for (const e of events) {
    const right = eventPath(e, "es");
    if (!written.has(right)) continue;
    redirect(`/${e.isFestival ? "conciertos" : "festivales"}/${e.slug}`, right);
  }

  console.log(`✅ Prerender SEO: ${count} páginas estáticas generadas (${monthPages} de ciudad + mes, ${redirects} redirecciones, ${pastPages} de eventos pasados, ${servicePages} de servicios noindex, ${extPages} de dónde dormir)`);
}
