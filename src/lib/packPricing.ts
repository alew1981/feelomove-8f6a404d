/**
 * Cálculo único del precio del pack (entradas + hotel), usado en la ficha del evento,
 * en la cesta móvil y en la página "Entrada + hotel".
 *
 * Regla de Alex (2026-12-08): por persona = (todas las entradas con gastos + habitación) / nº de entradas.
 * Nunca "entrada + media habitación": con 1 entrada la persona paga la habitación entera.
 *   total       = todas las entradas (con gastos) + habitación
 *   por persona = total / nº de entradas
 * Sin entradas en la cesta no hay "por persona": se muestra el precio de la habitación.
 */
export const ROOM_GUESTS = 2;

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Por persona para N entradas iguales + una habitación.
 * Los listados (Entrada + hotel) asumen 2 entradas, porque la tarifa es de habitación doble.
 */
export const perPersonPrice = (ticketUnit: number, roomTotal: number, tickets = ROOM_GUESTS) =>
  round2((ticketUnit * tickets + (roomTotal > 0 ? roomTotal : 0)) / Math.max(1, tickets));

/** Formato de precio según idioma: "19,80 €" en español, "€19.80" en inglés */
export const formatEur = (n: number, locale: string = "es") => {
  const v = round2(n);
  return locale === "en" ? `€${v.toFixed(2)}` : `${v.toFixed(2).replace(".", ",")} €`;
};

export interface PackSummary {
  ticketsCount: number;
  ticketsTotal: number;
  hotelTotal: number;
  total: number;
  perPerson: number;
}

export function packSummary(
  tickets: { price: number; fees: number; quantity: number }[],
  hotelTotal = 0,
): PackSummary {
  const ticketsCount = tickets.reduce((s, t) => s + t.quantity, 0);
  const ticketsTotal = round2(tickets.reduce((s, t) => s + (t.price + t.fees) * t.quantity, 0));
  const total = round2(ticketsTotal + hotelTotal);
  const perPerson = ticketsCount > 0 ? round2(total / ticketsCount) : round2(hotelTotal);
  return { ticketsCount, ticketsTotal, hotelTotal: round2(hotelTotal), total, perPerson };
}
