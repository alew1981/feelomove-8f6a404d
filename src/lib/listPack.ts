import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * "Ticket + hotel X per person" on list rows (mobile redesign, phase 1).
 * Source: mv_list_packs (per_person = (2 tickets with fees + cheapest room) / 2, Alex's rule).
 * Ventas: only show it when at least MIN_PACK_HOTELS hotels have a price that night.
 */
export const MIN_PACK_HOTELS = 5;

export interface PackRow {
  id: string;
  per_person: number | null;
  hotels_with_price: number | null;
}

export function packPriceOf(row: PackRow | undefined | null): number | null {
  if (!row) return null;
  const pp = Number(row.per_person);
  if (!(pp > 0) || !Number.isFinite(pp)) return null;
  if (Number(row.hotels_with_price || 0) < MIN_PACK_HOTELS) return null;
  return pp;
}

/** Map event id → pack price per person for the rows on screen (one query per list page) */
export function usePackMap(ids: (string | null | undefined)[]) {
  const clean = [...new Set(ids.filter((x): x is string => !!x))].sort();
  return useQuery({
    queryKey: ["list-packs", clean.join(",")],
    enabled: clean.length > 0,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const map = new Map<string, number>();
      for (let i = 0; i < clean.length; i += 150) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any)
          .from("mv_list_packs")
          .select("id, per_person, hotels_with_price")
          .in("id", clean.slice(i, i + 150));
        if (error) throw error;
        for (const r of (data || []) as PackRow[]) {
          const p = packPriceOf(r);
          if (p) map.set(String(r.id), p);
        }
      }
      return map;
    },
  }).data;
}
