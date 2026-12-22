import { perPersonPrice } from "./packPricing";

/**
 * "Coming from abroad": travel info per venue for EN event pages of events in Spain
 * (view v_event_venue_travel, one row per event_id; texts from Contenido, 14 venues).
 * Relative imports only: the prerender uses this file too.
 */
export interface VenueTravelFaq {
  q: string;
  a: string;
}

export interface VenueTravelRow {
  event_id: string;
  venue_name: string | null;
  venue_city: string | null;
  airport_en: string | null;
  transfer_en: string | null;
  getting_there_en: string | null;
  where_to_stay_en: string | null;
  faq_en: VenueTravelFaq[] | null;
}

export const VENUE_TRAVEL_COLUMNS =
  "event_id, venue_name, venue_city, airport_en, transfer_en, getting_there_en, where_to_stay_en, faq_en";

/** The block only shows when the venue has its "getting there" text */
export const showTravelBlock = (row?: VenueTravelRow | null): row is VenueTravelRow =>
  !!row && !!row.getting_there_en && row.getting_there_en.trim().length > 0;

export const travelFaq = (row?: VenueTravelRow | null): VenueTravelFaq[] =>
  (Array.isArray(row?.faq_en) ? row!.faq_en : []).filter((f) => f && f.q && f.a);

/** Sections in display order, empty ones left out */
export const travelSections = (row: VenueTravelRow) =>
  [
    { key: "airport", title: "Nearest airport", text: row.airport_en },
    { key: "transfer", title: "From the airport to the city", text: row.transfer_en },
    { key: "getting_there", title: `Getting to ${row.venue_name || "the venue"}`, text: row.getting_there_en },
    { key: "where_to_stay", title: "Where to stay", text: row.where_to_stay_en },
  ].filter((s): s is { key: string; title: string; text: string } => !!s.text && s.text.trim().length > 0);

/**
 * "Ticket + 1 hotel night from €X per person": same rule as the rest of the site,
 * (2 tickets + room) / 2. Null when either price is missing.
 */
export const travelPackFrom = (minTicket?: number | null, minRoom?: number | null): number | null => {
  const t = Number(minTicket);
  const r = Number(minRoom);
  if (!(t > 0) || !(r > 0) || !Number.isFinite(r)) return null;
  return perPersonPrice(t, r);
};

/** FAQPage entries for JSON-LD */
export const travelFaqLd = (faq: VenueTravelFaq[]) =>
  faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }));
