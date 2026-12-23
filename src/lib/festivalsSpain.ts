/**
 * "Festivals in Spain 2027" (EN only). Plan of Tráfico for European visitors
 * (trafico/europeos/festivals-in-spain-2027.md); texts by Contenido
 * (contenido/festivals-in-spain-2027-en.md). Dates always come from the database.
 * Relative imports only: the prerender uses this file too.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = any;

export const FESTIVALS_SPAIN_YEAR = 2027;
export const FESTIVALS_SPAIN_PATH = "/en/festivals-in-spain-2027";
export const FESTIVALS_SPAIN_SEO = {
  title: "Festivals in Spain 2027: Dates, Tickets & Where to Stay",
  description:
    "Primavera Sound, Mad Cool, Sónar, BBK Live, FIB, Arenal Sound and more: 2027 dates, the nearest airport and hotels near each festival, in one place.",
  h1: "Music festivals in Spain 2027",
};

export const FESTIVALS_SPAIN_INTRO =
  "Spain is one of the easiest places in Europe to combine a music festival with a proper trip. The season runs from spring into late summer, with long, warm evenings and line-ups that mix global headliners with Spanish and Latin artists. Many festivals sit in cities you would want to visit anyway, like Barcelona, Madrid, Bilbao or Seville, while others are a few steps from the Mediterranean or the Atlantic, so you can spend the day on the beach and the night in front of the stage. Below you will find every big festival in Spain in 2027, the nearest airport and hotels close to each site.";

export const FESTIVALS_SPAIN_FAQ: { q: string; a: string }[] = [
  {
    q: "When is festival season in Spain?",
    a: "Festival season starts in spring and peaks from June to August, when most of the big festivals take place. Some events, like Starlite in Marbella, run over several weeks through the summer, so check the dates of each festival below.",
  },
  {
    q: "Which festivals are near the beach?",
    a: "FIB in Benicàssim and Arenal Sound in Burriana are on the Mediterranean coast, with beaches a short walk or ride from the festival. Starlite (Marbella) and Concert Music Festival (Chiclana) are on the southern coast, Primavera Sound takes place by the sea in Barcelona, and Resurrection Fest is in Viveiro, a coastal town in Galicia.",
  },
  {
    q: "How do I get from the airport to the festival?",
    a: "City festivals in Barcelona, Madrid, Bilbao and Seville are easy to reach by metro, train or bus from the nearest airport. For coastal festivals you usually fly into the nearest big airport (Valencia for FIB and Arenal Sound, Málaga for Starlite, Jerez or Seville for Chiclana, A Coruña or Santiago for Resurrection Fest) and continue by train, bus or festival shuttle. Each festival's \"Where to stay\" page has the details.",
  },
  {
    q: "Should I book my hotel before the line-up is announced?",
    a: "Yes, if you already know you want to go. Hotels near big festivals fill up quickly and prices usually rise as the dates get closer. Booking a room with free cancellation early keeps your options open while the line-up is still being announced.",
  },
];

/** Minimum number of hotels with a price before "Hotels from" is shown */
export const MIN_HOTELS_FOR_PRICE = 5;

export interface FestivalDef {
  key: string;
  name: string;
  city: string;
  genre: string;
  airport: string;
  /** Festival outside Ticketmaster: ext_events.slug */
  ext?: string;
  /** Ticketmaster: events whose name (or venue) matches, in that city */
  tm?: { name?: RegExp; venue?: RegExp; city: string };
  /** false: no hotel price (Chiclana until summer rates are out) */
  hotelPrice?: boolean;
}

export const FESTIVALS_SPAIN: FestivalDef[] = [
  { key: "matinee", name: "Matinée Easter Weekend", city: "Barcelona", genre: "Electronic", airport: "Barcelona-El Prat (BCN)", tm: { name: /mat[ií]n[eé]e easter weekend/i, city: "Barcelona" } },
  { key: "vina-rock", name: "Viña Rock", city: "Villarrobledo", genre: "Rock / rap", airport: "Valencia (VLC) or Madrid (MAD)", ext: "vina-rock-2027" },
  { key: "primavera", name: "Primavera Sound", city: "Barcelona", genre: "Indie / pop", airport: "Barcelona-El Prat (BCN)", ext: "primavera-sound-2027" },
  { key: "sonar", name: "Sónar", city: "Barcelona", genre: "Electronic", airport: "Barcelona-El Prat (BCN)", ext: "sonar-2027" },
  { key: "iconica", name: "Icónica Sevilla Fest", city: "Seville", genre: "Pop / various", airport: "Seville (SVQ)", tm: { name: /ic[oó]nica/i, city: "Sevilla" } },
  { key: "resurrection", name: "Resurrection Fest", city: "Viveiro", genre: "Metal", airport: "A Coruña (LCG) or Santiago (SCQ)", ext: "resurrection-fest-2027" },
  { key: "mad-cool", name: "Mad Cool", city: "Madrid", genre: "Rock / indie", airport: "Madrid-Barajas (MAD)", ext: "mad-cool-2027" },
  { key: "bbk", name: "Bilbao BBK Live", city: "Bilbao", genre: "Indie / rock", airport: "Bilbao (BIO)", ext: "bbk-live-2027" },
  { key: "starlite", name: "Starlite", city: "Marbella", genre: "Pop / various", airport: "Málaga (AGP)", tm: { name: /starlite/i, venue: /starlite/i, city: "Marbella" } },
  { key: "fib", name: "FIB Benicàssim", city: "Benicàssim", genre: "Indie / pop", airport: "Valencia (VLC) or Castellón (CDT)", ext: "fib-2027" },
  { key: "arenal", name: "Arenal Sound", city: "Burriana", genre: "Pop / urban", airport: "Valencia (VLC) or Castellón (CDT)", ext: "arenal-sound-2027" },
  { key: "concert-music", name: "Concert Music Festival", city: "Chiclana", genre: "Pop / various", airport: "Jerez (XRY) or Seville (SVQ)", tm: { name: /concert music festival/i, city: "Chiclana de la Frontera" }, hotelPrice: false },
];

export interface FestivalCard {
  key: string;
  name: string;
  city: string;
  genre: string;
  airport: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  href: string;
  /** Lowest price of one night near the festival, when there are enough hotels */
  hotelFrom: number | null;
  ticketmaster: boolean;
}

export interface TmEventRow {
  id: string | number;
  slug: string;
  name: string | null;
  venue_name: string | null;
  venue_city: string | null;
  event_type: string | null;
  event_date: string | null;
}
export interface ExtEventRow {
  id: number;
  slug: string;
  fecha_inicio: string;
  fecha_fin: string | null;
}
export interface HotelPriceRow {
  key: string | number; // event id
  price: number | null;
}

const day = (d: string | null | undefined) => String(d || "").slice(0, 10);
const inYear = (d: string) => d.startsWith(String(FESTIVALS_SPAIN_YEAR));

export function tmMatches(def: FestivalDef, e: TmEventRow): boolean {
  if (!def.tm) return false;
  if ((e.venue_city || "").toLowerCase() !== def.tm.city.toLowerCase()) return false;
  return (!!def.tm.name && def.tm.name.test(e.name || "")) || (!!def.tm.venue && def.tm.venue.test(e.venue_name || ""));
}

/** Cheapest night when at least MIN_HOTELS_FOR_PRICE hotels have a price */
export function hotelFrom(prices: (number | null | undefined)[]): number | null {
  const valid = prices.map(Number).filter((p) => p > 0 && Number.isFinite(p));
  if (valid.length < MIN_HOTELS_FOR_PRICE) return null;
  return Math.min(...valid);
}

/** Builds the cards from already fetched rows; sorted by start date, festivals without 2027 dates left out */
export function buildFestivalCards(
  tm: TmEventRow[],
  ext: ExtEventRow[],
  pricesByTmEvent: Map<string, number[]>,
  pricesByExt: Map<number, number[]>,
): FestivalCard[] {
  const cards: FestivalCard[] = [];
  for (const def of FESTIVALS_SPAIN) {
    const base = { key: def.key, name: def.name, city: def.city, genre: def.genre, airport: def.airport };
    if (def.ext) {
      const x = ext.find((r) => r.slug === def.ext);
      if (!x || !inYear(day(x.fecha_inicio))) continue;
      cards.push({
        ...base,
        start: day(x.fecha_inicio),
        end: day(x.fecha_fin || x.fecha_inicio),
        href: `/en/where-to-stay/${x.slug}`,
        hotelFrom: def.hotelPrice === false ? null : hotelFrom(pricesByExt.get(x.id) || []),
        ticketmaster: false,
      });
    } else if (def.tm) {
      const list = tm
        .filter((e) => tmMatches(def, e) && inYear(day(e.event_date)))
        .sort((a, b) => day(a.event_date).localeCompare(day(b.event_date)));
      if (!list.length) continue;
      const first = list[0];
      cards.push({
        ...base,
        start: day(first.event_date),
        end: day(list[list.length - 1].event_date),
        href: `${first.event_type === "festival" ? "/en/festivals" : "/en/tickets"}/${first.slug}`,
        hotelFrom: def.hotelPrice === false ? null : hotelFrom(pricesByTmEvent.get(String(first.id)) || []),
        ticketmaster: true,
      });
    }
  }
  return cards.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "3–5 Jun 2027", "30 Jun – 3 Jul 2027", "26 Jun – 14 Aug 2027" */
export function festivalDates(start: string, end: string): string {
  const [ys, ms, ds] = start.split("-").map(Number);
  const [ye, me, de] = (end || start).split("-").map(Number);
  if (!ys || !ms || !ds) return "";
  if (start === end || !ye) return `${ds} ${MONTHS[ms - 1]} ${ys}`;
  if (ms === me && ys === ye) return `${ds}–${de} ${MONTHS[ms - 1]} ${ys}`;
  return `${ds} ${MONTHS[ms - 1]} – ${de} ${MONTHS[me - 1]} ${ye}`;
}

/** Fetches everything the page needs (client and prerender) */
export async function fetchFestivalCards(supabase: Client): Promise<FestivalCard[]> {
  const from = `${FESTIVALS_SPAIN_YEAR}-01-01`;
  const to = `${FESTIVALS_SPAIN_YEAR + 1}-01-01`;
  const [tmRes, extRes] = await Promise.all([
    supabase
      .from("tm_tbl_events")
      .select("id, slug, name, venue_name, venue_city, event_type, event_date")
      .eq("domain", "spain")
      .eq("is_package", false)
      .eq("is_transport", false)
      .gte("event_date", new Date().toISOString())
      .gte("event_date", from)
      .lt("event_date", to)
      .or("name.ilike.%easter weekend%,name.ilike.%icónica%,name.ilike.%iconica%,name.ilike.%starlite%,venue_name.ilike.%starlite%,name.ilike.%concert music festival%")
      .order("event_date", { ascending: true })
      .limit(500),
    supabase.from("ext_events").select("id, slug, fecha_inicio, fecha_fin").eq("publicado", true),
  ]);
  if (tmRes.error) throw tmRes.error;
  if (extRes.error) throw extRes.error;
  const tm = (tmRes.data || []) as TmEventRow[];
  const ext = (extRes.data || []) as ExtEventRow[];

  // First event of each Ticketmaster festival and every ext festival: hotel prices
  const firstIds: string[] = [];
  for (const def of FESTIVALS_SPAIN) {
    if (!def.tm || def.hotelPrice === false) continue;
    const first = tm.filter((e) => tmMatches(def, e)).sort((a, b) => day(a.event_date).localeCompare(day(b.event_date)))[0];
    if (first) firstIds.push(String(first.id));
  }
  const extIds = ext.filter((x) => FESTIVALS_SPAIN.some((d) => d.ext === x.slug && d.hotelPrice !== false)).map((x) => x.id);
  const [tmPrices, extPrices] = await Promise.all([
    firstIds.length
      ? supabase.from("lite_tbl_event_hotel_prices").select("event_id, suggested_selling_price, min_price, nights").in("event_id", firstIds).eq("is_available", true).limit(2000)
      : { data: [] },
    extIds.length
      ? supabase.from("ext_event_hotels").select("ext_event_id, selling_price").in("ext_event_id", extIds).not("selling_price", "is", null).limit(2000)
      : { data: [] },
  ]);
  const pricesByTm = new Map<string, number[]>();
  for (const r of (tmPrices.data || []) as { event_id: string | number; suggested_selling_price: number | null; min_price: number | null; nights: number | null }[]) {
    const total = Number(r.suggested_selling_price || r.min_price);
    if (!(total > 0)) continue;
    const perNight = total / Math.max(1, Number(r.nights) || 1);
    const k = String(r.event_id);
    pricesByTm.set(k, [...(pricesByTm.get(k) || []), perNight]);
  }
  const pricesByExt = new Map<number, number[]>();
  for (const r of (extPrices.data || []) as { ext_event_id: number; selling_price: number | null }[]) {
    if (!(Number(r.selling_price) > 0)) continue;
    pricesByExt.set(r.ext_event_id, [...(pricesByExt.get(r.ext_event_id) || []), Number(r.selling_price)]);
  }
  return buildFestivalCards(tm, ext, pricesByTm, pricesByExt);
}

/** JSON-LD: ItemList of the festivals + FAQPage */
export function festivalsSpainJsonLd(cards: FestivalCard[], base: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemList",
        name: FESTIVALS_SPAIN_SEO.h1,
        itemListElement: cards.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "MusicEvent",
            name: `${c.name} ${FESTIVALS_SPAIN_YEAR}`,
            startDate: c.start,
            endDate: c.end,
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: { "@type": "Place", name: c.city, address: { "@type": "PostalAddress", addressLocality: c.city, addressCountry: "ES" } },
            url: `${base}${c.href}`,
          },
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: FESTIVALS_SPAIN_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}
