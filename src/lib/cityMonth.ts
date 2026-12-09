// Páginas de ciudad + mes: /destinos/madrid/enero-2027 y /en/destinations/madrid/january-2027.
// Se usa en la app (ruta y textos), en el prerender y en el sitemap del build: no importar nada con alias "@".

export const CITY_MONTH_MIN_EVENTS = 3;

const SLUGS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SLUGS_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NAMES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "enero-2027" o "january-2027" → "2027-01" (null si no es un mes válido) */
export function parseMonthSlug(slug: string | undefined | null): string | null {
  const m = /^([a-z]+)-(\d{4})$/.exec(String(slug || "").toLowerCase());
  if (!m) return null;
  let idx = SLUGS_ES.indexOf(m[1]);
  if (idx < 0) idx = SLUGS_EN.indexOf(m[1]);
  const year = Number(m[2]);
  if (idx < 0 || year < 2020 || year > 2099) return null;
  return `${year}-${String(idx + 1).padStart(2, "0")}`;
}

/** "2027-01" → "enero-2027" / "january-2027" */
export function monthSlug(key: string, lang: "es" | "en"): string {
  const [y, m] = key.split("-").map(Number);
  return `${(lang === "en" ? SLUGS_EN : SLUGS_ES)[m - 1]}-${y}`;
}

/** "2027-01" → "enero de 2027" / "January 2027" */
export function monthLabel(key: string, lang: "es" | "en"): string {
  const [y, m] = key.split("-").map(Number);
  return lang === "en" ? `${NAMES_EN[m - 1]} ${y}` : `${SLUGS_ES[m - 1]} de ${y}`;
}

export function cityMonthPath(citySlug: string, key: string, lang: "es" | "en"): string {
  return lang === "en"
    ? `/en/destinations/${citySlug}/${monthSlug(key, "en")}`
    : `/destinos/${citySlug}/${monthSlug(key, "es")}`;
}

/** "YYYY-MM" de una fecha ISO real (las de 9999 son "sin fecha") */
export function monthKeyOf(iso: string | null | undefined): string | null {
  if (!iso || iso.startsWith("9999")) return null;
  const y = Number(iso.slice(0, 4));
  return y > 2099 ? null : iso.slice(0, 7);
}
