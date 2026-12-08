/**
 * Nombre de festival limpio para agrupar sus fechas en una sola tarjeta.
 * Ticketmaster (sobre todo DE/NL) mete la fecha y la fase de venta en el nombre:
 *   "Early Bird – Young Euro Classic 2027 | 23.07.2027" → "Young Euro Classic 2027"
 */
export const cleanFestivalName = (name: string): string => {
  let n = (name || "").trim();
  // Tramo final tras " | " que lleva una fecha: " | Saturday, 19.06.2027", " | 2-day pass, 19-20.06.2027"
  n = n.replace(/\s+\|\s+[^|]*\d{1,2}[./]\d{1,2}[^|]*$/u, "");
  // Sufijo de fecha: " | 23.07.2027", " - 23/07/2027", " (23.07.2027)", " | 23.07."
  n = n.replace(/\s*[|\-–—(]\s*\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?\.?\s*\)?\s*$/u, "");
  // Prefijo de fase de venta: "Early Bird –", "Pre-Sale -", "Presale:", "Last Minute |"
  n = n.replace(/^\s*(?:super\s+)?(?:early[\s-]?bird|pre[\s-]?sale|presale|vorverkauf|last[\s-]?minute)\s*(?:tickets?)?\s*[-–—:|]\s*/iu, "");
  return n.trim() || (name || "").trim();
};

