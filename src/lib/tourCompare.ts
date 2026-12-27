/**
 * "Ver a tu artista en Europa" (idea 5 de Innovación): dónde sale más barato ver al artista,
 * entrada + 1 noche de hotel por persona (2 personas), sin transporte.
 * Datos: vista public.v_artist_tour_compare (BBDD, recalculada a diario): una fila por artista y ciudad,
 * primera fecha con entrada y 3+ hoteles; total_pp = (2 entradas + habitación) / 2 (regla de packPricing.ts).
 * Spec: innovacion/idea5-comparador-europa-2026-12-17.md.
 */

export type CompareLang = "es" | "en";

export interface TourCompareRow {
  artist_slug: string;
  artista: string;
  ciudad: string;
  ciudad_es?: string | null;
  pais?: string | null;
  es_espana: boolean;
  primera_fecha: string;
  slug: string;
  entrada_min: number | string;
  hotel_mediana_1n: number | string;
  n_hoteles?: number | null;
  total_pp: number | string;
  puesto: number;
  n_paises: number;
  tiene_espana: boolean;
}

export const MIN_COUNTRIES = 2;
/** Filas que se ven sin desplegar (más las de España, que siempre se ven) */
export const VISIBLE_ROWS = 4;

/** Filas válidas, de más barata a más cara; sin la del evento actual si se pasa su slug. */
export function compareRows(rows: TourCompareRow[] | null | undefined, excludeSlug?: string | null): TourCompareRow[] {
  return (rows || [])
    .filter((r) => r.tiene_espana && r.n_paises >= MIN_COUNTRIES && Number(r.total_pp) > 0 && r.slug !== excludeSlug)
    .sort((a, b) => Number(a.total_pp) - Number(b.total_pp) || a.puesto - b.puesto);
}

/** Lo que se ve sin desplegar: las VISIBLE_ROWS más baratas y, además, todas las de España. */
export function visibleRows(rows: TourCompareRow[], expanded: boolean): TourCompareRow[] {
  if (expanded) return rows;
  return rows.filter((r, i) => i < VISIBLE_ROWS || r.es_espana);
}

export const cityName = (r: TourCompareRow, lang: CompareLang) => (lang === "es" ? r.ciudad_es || r.ciudad : r.ciudad);

/** Euros redondeados: "158 €" en español, "€158" en inglés */
export const eur = (n: number | string, lang: CompareLang) => {
  const v = Math.round(Number(n));
  return lang === "en" ? `€${v}` : `${v} €`;
};

export function shortDate(iso: string, lang: CompareLang): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return d.toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
}

export const COMPARE_TXT = {
  es: {
    title: (a: string) => `¿Dónde te sale mejor ver a ${a}?`,
    soldOutTitle: "¿Agotado? Mira otras ciudades de la gira",
    label: "Entrada + 1 noche de hotel, por persona (2 personas), sin transporte",
    cheapest: "Más barato",
    spain: "España",
    spainBest: "España es la opción más barata de la gira.",
    note: "No incluye vuelo ni tren: súmalo antes de decidir.",
    ticket: "entrada desde",
    hotel: "habitación",
    more: (n: number) => `Ver las ${n} ciudades`,
    less: "Ver menos",
    faq: "Preguntas frecuentes sobre la gira",
  },
  en: {
    title: (a: string) => `Where is it cheapest to see ${a}?`,
    soldOutTitle: "Sold out? Check other cities on the tour",
    label: "Ticket + 1 hotel night, per person (2 people), travel not included",
    cheapest: "Cheapest",
    spain: "Spain",
    spainBest: "Spain is the cheapest option on the tour.",
    note: "Flights and trains not included: add them before deciding.",
    ticket: "ticket from",
    hotel: "room",
    more: (n: number) => `See all ${n} cities`,
    less: "See less",
    faq: "Tour FAQ",
  },
};

/** Textos "Gira europea de X" de Contenido (public.tm_tbl_tour_content, clave artist_slug) */
export interface TourContent {
  artist_slug: string;
  artist_name?: string | null;
  seo_title_es?: string | null;
  seo_title_en?: string | null;
  meta_description_es?: string | null;
  meta_description_en?: string | null;
  intro_es?: string | null;
  intro_en?: string | null;
  comparativa_es?: string | null;
  comparativa_en?: string | null;
  faq_es?: { q: string; a: string }[] | null;
  faq_en?: { q: string; a: string }[] | null;
  espana_mejor?: boolean | null;
  /** v_tour_content_live: ¿la ciudad más barata de la gira está hoy en España? (calculado en cada consulta) */
  espana_mejor_live?: boolean | null;
}

/**
 * Texto neutro de Contenido (el mismo que ya llevan las giras sin afirmación de precio).
 * Se usa cuando el texto escrito dice lo contrario de lo que da hoy el comparador
 * (p. ej. "Madrid es la apuesta segura" con otra ciudad más barata).
 */
export const NEUTRAL_COMPARATIVA: Record<CompareLang, string> = {
  es: "Nuestro comparador suma, para cada ciudad, la entrada más barata y la mediana de una noche de hotel la noche del concierto, por persona y con dos personas por habitación. Los precios se actualizan cada día y el orden de las ciudades cambia, así que mira el comparador antes de decidir. Ojo: no incluye el vuelo ni el tren. Si la fecha española se agota, las demás ciudades son tu plan B.",
  en: "Our comparison adds up, for each city, the cheapest ticket and the median price of one hotel night on the concert night, per person with two sharing a room. Prices update every day and the ranking of cities changes, so check the comparison before deciding. Note that it does not include flights or trains. If the Spanish date sells out, the other cities are your plan B.",
};

/** true si el texto se escribió con una conclusión (España mejor / peor) que el cálculo de hoy ya no da */
export const comparativaIsStale = (c: Pick<TourContent, "espana_mejor" | "espana_mejor_live"> | null | undefined): boolean =>
  !!c && typeof c.espana_mejor === "boolean" && typeof c.espana_mejor_live === "boolean" && c.espana_mejor !== c.espana_mejor_live;

export const tourText = (c: TourContent | null | undefined, field: "seo_title" | "meta_description" | "intro" | "comparativa", lang: CompareLang): string => {
  if (field === "comparativa" && comparativaIsStale(c)) return NEUTRAL_COMPARATIVA[lang];
  const v = c?.[`${field}_${lang}` as keyof TourContent];
  return typeof v === "string" ? v.trim() : "";
};

export const tourFaq = (c: TourContent | null | undefined, lang: CompareLang): { q: string; a: string }[] => {
  const v = c?.[`faq_${lang}` as keyof TourContent];
  return Array.isArray(v) ? v.filter((f) => f && f.q && f.a) : [];
};

/** Un solo FAQPage: preguntas de la ficha de artista (o de la vista de schema) + las de la gira, sin repetir */
export function mergedFaqPage(base: { q: string; a: string }[], tour: { q: string; a: string }[]) {
  const seen = new Set<string>();
  const all = [...base, ...tour].filter((f) => {
    const k = f.q.trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (!all.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: all.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Preguntas de un FAQPage de JSON-LD (mv_artists_schema_org.faq_schema_*) */
export function faqFromSchema(schema: unknown): { q: string; a: string }[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const me = (schema as any)?.mainEntity;
  if (!Array.isArray(me)) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return me.map((m: any) => ({ q: String(m?.name || ""), a: String(m?.acceptedAnswer?.text || "") })).filter((f) => f.q && f.a);
}
