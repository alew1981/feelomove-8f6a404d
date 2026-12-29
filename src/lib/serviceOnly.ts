/**
 * Fichas que son solo un servicio y no llevan entrada: parking, autobús/shuttle, Fast Track,
 * upgrades y "Vinyl Room" (ticket not included). No deben indexarse ni ir al sitemap.
 * Los paquetes que SÍ incluyen entrada (VIP, Premium Seats…) se quedan indexables (decisión de Alex).
 * mv_events_meta_tags.noindex solo marca "plaza-de-parking-*", así que el prerender y el sitemap
 * lo deciden aquí: is_transport de tm_tbl_events o este patrón en el nombre.
 */
export const SERVICE_ONLY_PATTERN =
  "parking|fast ?track|shuttle|autob[uú]s|upgrade|vinyl room|ticket not included|no ticket included|entrada no incluida";

const re = new RegExp(SERVICE_ONLY_PATTERN, "i");

export const isServiceOnly = (e: { name?: string | null; is_transport?: boolean | null }) =>
  e.is_transport === true || re.test(e.name || "");
