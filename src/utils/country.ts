/**
 * Código ISO 3166-1 alfa-2 a partir del país del recinto (tm_tbl_events.venue_country).
 * Ticketmaster lo da con nombre (p. ej. "España", "Netherlands", "Portugal").
 * Si no se reconoce, se devuelve "ES" (mercado principal).
 */
const COUNTRY_CODES: Record<string, string> = {
  "espana": "ES", "spain": "ES", "es": "ES",
  "netherlands": "NL", "paises bajos": "NL", "the netherlands": "NL", "nederland": "NL", "holanda": "NL", "nl": "NL",
  "portugal": "PT", "pt": "PT",
  "belgium": "BE", "belgica": "BE", "be": "BE",
  "germany": "DE", "alemania": "DE", "de": "DE",
  "france": "FR", "francia": "FR", "fr": "FR",
  "austria": "AT", "at": "AT",
  "switzerland": "CH", "suiza": "CH", "ch": "CH",
  "denmark": "DK", "dinamarca": "DK", "dk": "DK",
  "norway": "NO", "noruega": "NO", "no": "NO",
  "sweden": "SE", "suecia": "SE", "se": "SE",
  "finland": "FI", "finlandia": "FI", "fi": "FI",
  "poland": "PL", "polonia": "PL", "pl": "PL",
  "italy": "IT", "italia": "IT", "it": "IT",
  "czech republic": "CZ", "czechia": "CZ", "czechrepublic": "CZ", "republica checa": "CZ", "chequia": "CZ", "cz": "CZ",
  "united kingdom": "GB", "reino unido": "GB", "gb": "GB", "uk": "GB",
};

export function countryCode(country: string | null | undefined): string {
  if (!country) return "ES";
  const key = String(country)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  return COUNTRY_CODES[key] || "ES";
}
