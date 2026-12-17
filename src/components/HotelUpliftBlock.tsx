import { useQuery } from "@tanstack/react-query";
import { BedDouble } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/track";
import { type HotelUpliftRow, type UpliftLang, upliftCopy } from "@/lib/hotelUplift";

/** Fila de v_event_hotel_uplift del evento (null si no hay dato) */
export function useHotelUplift(eventId?: string | null) {
  return useQuery({
    queryKey: ["hotel-uplift", eventId],
    queryFn: async () => {
      // La vista aún no está en los tipos generados de Supabase
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("v_event_hotel_uplift")
        .select("event_id, hoteles, subida_pct, subida_pct_mostrar, sold_out, mostrar_bloque, motivo")
        .eq("event_id", eventId)
        .maybeSingle();
      if (error) throw error;
      return (data || null) as HotelUpliftRow | null;
    },
    enabled: !!eventId,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

/** "¿Ya tienes entrada? Reserva ya tu hotel": en la ficha, arriba del bloque de hoteles */
const HotelUpliftBlock = ({ eventId, row, availableHotels, lang }: { eventId?: string | null; row?: HotelUpliftRow | null; availableHotels: number; lang: UpliftLang }) => {
  const data = row;
  const copy = upliftCopy(data, availableHotels, lang);
  if (!copy) return null;

  return (
    <section aria-labelledby="hotel-uplift-heading" className="rounded-2xl border-2 border-accent bg-accent/10 p-4 mb-6">
      <h2 id="hotel-uplift-heading" className="font-black text-lg leading-snug flex items-start gap-2 mb-1">
        <BedDouble className="h-5 w-5 mt-0.5 shrink-0" aria-hidden />
        {copy.title}
      </h2>
      <p className="text-sm text-muted-foreground mb-3">{copy.text}</p>
      <a
        href="#hotels-list"
        onClick={(e) => {
          e.preventDefault();
          track("click_hotel_uplift", { event_id: eventId, variant: copy.variant, subida_pct: data?.subida_pct_mostrar ?? null });
          document.getElementById("hotels-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        className="inline-flex h-11 px-5 rounded-full bg-foreground text-background items-center font-bold text-sm"
      >
        {copy.button}
      </a>
    </section>
  );
};

export default HotelUpliftBlock;
