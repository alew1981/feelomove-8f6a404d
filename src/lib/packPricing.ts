/**
 * Cálculo único del precio del pack (entrada + hotel), usado en la ficha del evento,
 * en la cesta móvil y en la página "Entrada + hotel".
 *
 * Los precios de hotel son por habitación para 2 adultos (LiteAPI, adults=2), así que:
 *   por persona = precio medio de una entrada (con gastos) + habitación / 2
 *   total       = todas las entradas (con gastos) + habitación
 */
export const ROOM_GUESTS = 2;

export const perPersonPrice = (ticketUnit: number, roomTotal: number) =>
  round2(ticketUnit + (roomTotal > 0 ? roomTotal / ROOM_GUESTS : 0));

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Mismo formato en toda la web: "€19.80" */
export const formatEur = (n: number) => `€${round2(n).toFixed(2)}`;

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
  const ticketUnit = ticketsCount > 0 ? ticketsTotal / ticketsCount : 0;
  const total = round2(ticketsTotal + hotelTotal);
  const perPerson = ticketsCount > 0 ? perPersonPrice(ticketUnit, hotelTotal) : round2(hotelTotal / ROOM_GUESTS);
  return { ticketsCount, ticketsTotal, hotelTotal: round2(hotelTotal), total, perPerson };
}
