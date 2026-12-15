import { useQuery } from "@tanstack/react-query";
import { getSupabase } from "@/integrations/supabase/lazyClient";
import { demandWeightsFromRows, type DemandWeights } from "@/lib/justAnnounced";

/** Pesos de demanda de Search Console (an_demand_weights). null si la tabla no existe o está vacía. */
export function useDemandWeights() {
  return useQuery<DemandWeights | null>({
    queryKey: ["demand-weights"],
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      try {
        const supabase = await getSupabase();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any).from("an_demand_weights").select("dim,key,weight").limit(5000);
        if (error) return null;
        return demandWeightsFromRows(data);
      } catch {
        return null;
      }
    },
  });
}
