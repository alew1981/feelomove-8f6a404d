/**
 * "¿Ya tienes entrada? Asegura el hotel": cuánto más caros están los hoteles cercanos la noche del evento.
 * Datos: vista public.v_event_hotel_uplift (BBDD, recalculada a diario). Reglas y textos validados por
 * Ventas y Hoteles (innovacion/idea3-asegura-hotel-2026-12-17.md): cifra solo con 8+ hoteles, redondeo
 * hacia abajo a múltiplos de 5, "más del doble" desde +100 %, variante para agotado. Sin "cancelación
 * gratuita", sin "últimas habitaciones" y sin atribuir la causa al concierto.
 */

export type UpliftLang = "es" | "en";

export interface HotelUpliftRow {
  event_id: string;
  hoteles?: number | null;
  subida_pct?: number | string | null;
  sold_out?: boolean | null;
  mostrar_bloque?: boolean | null;
  motivo?: string | null;
}

export interface UpliftCopy {
  title: string;
  text: string;
  button: string;
  variant: "agotado" | "cifra" | "doble" | "sin_cifra";
}

const TXT = {
  es: {
    title: "¿Ya tienes entrada? Reserva ya tu hotel",
    figure: (x: number) => `Esa noche, los hoteles cercanos cuestan de media un ${x} % más que otras noches. Los mejor situados suelen llenarse antes.`,
    double: "Esa noche, los hoteles cercanos cuestan de media más del doble que otras noches. Los mejor situados suelen llenarse antes.",
    noFigure: "Esa noche, los hoteles cercanos están bastante más caros que otras noches. Los mejor situados suelen llenarse antes.",
    generic: "En noches con eventos así, los hoteles cercanos suelen subir de precio y los mejor situados se llenan antes.",
    soldOut: "Las entradas están agotadas. Si ya tienes la tuya, reserva pronto: en noches así los hoteles cercanos suelen llenarse rápido.",
    button: "Ver hoteles",
  },
  en: {
    title: "Got your ticket? Book your hotel now",
    figure: (x: number) => `That night, nearby hotels cost on average ${x}% more than on other nights. The best-located ones tend to fill up first.`,
    double: "That night, nearby hotels cost on average more than twice as much as on other nights. The best-located ones tend to fill up first.",
    noFigure: "That night, nearby hotels are noticeably more expensive than on other nights. The best-located ones tend to fill up first.",
    generic: "On event nights like this, nearby hotels tend to go up in price and the best-located ones fill up first.",
    soldOut: "Tickets are sold out. If you already have yours, book early: on nights like this, nearby hotels tend to fill up fast.",
    button: "See hotels",
  },
};

export const MIN_HOTELS_FOR_FIGURE = 8;

/**
 * Apagado el 17/12: la vista compara con "cualquier otra noche" del mismo hotel y mezcla ferias y
 * temporadas (Karol G Sevilla +92 % frente a +9 % con el mismo día de la semana). Hasta que BBDD cambie
 * el método (innovacion/idea4-indice-hoteles-revision-2026-12-17.md) no se enseña porcentaje ni
 * "más caros esa noche": solo un texto general. Volver a true cuando la vista sea fiable.
 */
export const SHOW_UPLIFT_FIGURE = false;

/**
 * Texto del bloque, o null si no se debe enseñar: la vista no lo pide, o la ficha no tiene
 * ningún hotel disponible (el botón no llevaría a nada).
 */
export function upliftCopy(row: HotelUpliftRow | null | undefined, availableHotels: number, lang: UpliftLang, showFigure = SHOW_UPLIFT_FIGURE): UpliftCopy | null {
  if (!row || !row.mostrar_bloque || availableHotels <= 0) return null;
  const t = TXT[lang];
  const base = { title: t.title, button: t.button };
  if (row.sold_out || row.motivo === "agotado") return { ...base, text: t.soldOut, variant: "agotado" };
  const pct = Number(row.subida_pct);
  if (!Number.isFinite(pct) || pct <= 0) return null;
  if (!showFigure) return { ...base, text: t.generic, variant: "sin_cifra" };
  if ((row.hoteles ?? 0) < MIN_HOTELS_FOR_FIGURE) return { ...base, text: t.noFigure, variant: "sin_cifra" };
  if (pct >= 100) return { ...base, text: t.double, variant: "doble" };
  const x = Math.floor(pct / 5) * 5;
  return { ...base, text: t.figure(x), variant: "cifra" };
}
