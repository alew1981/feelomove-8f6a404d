/**
 * Temporada para títulos y textos SEO, sin años fijos en el código.
 * De septiembre a diciembre ya se venden fechas del año siguiente: "2026-2027".
 */
export function seasonLabel(now: Date = new Date()): string {
  const y = now.getFullYear();
  return now.getMonth() >= 8 ? `${y}-${y + 1}` : String(y);
}
export const SEASON = seasonLabel();
