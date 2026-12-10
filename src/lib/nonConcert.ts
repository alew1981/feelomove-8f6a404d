/**
 * Productos que no son un concierto (suplementos de otro evento): palcos y suites,
 * lounges, hospitality, meet & greet, camping, merch... Salían en los listados
 * mezclados con los conciertos ("Ticketmaster Suite Berlin", "| Box seat").
 * La vista mv_list_events ya quita parking/bus con is_service; esto completa la lista.
 * Patrón POSIX para PostgREST (imatch) y también válido en JS.
 */
export const NON_CONCERT_PATTERN =
  "ticketmaster suite|box seat|logen-seat|sky lounge|hospitality|meet ?& ?greet|early entry|merch package|^camping|campercamping|groepscamping|partyplek";

const re = new RegExp(NON_CONCERT_PATTERN, "i");
export const isNonConcert = (name: string | null | undefined) => re.test(name || "");
