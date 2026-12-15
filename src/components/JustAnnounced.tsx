import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import EventCard from "@/components/EventCard";
import EventListCard from "@/components/EventListCard";
import { NON_CONCERT_PATTERN } from "@/lib/nonConcert";
import { justAnnouncedSince, pickJustAnnounced, spainPriority } from "@/lib/justAnnounced";
import { useDemandWeights } from "@/hooks/useDemandWeights";

interface Props {
  citySlug: string;
  cityName: string;
  locale: string;
  limit?: number;
}

/** Bloque "Recién anunciados" de una ciudad: eventos dados de alta hace poco, uno por artista. */
const JustAnnounced = ({ citySlug, cityName, locale, limit = 8 }: Props) => {
  const since = justAnnouncedSince();
  const { data: weights, isFetched: weightsReady } = useDemandWeights();
  const { data = [] } = useQuery({
    queryKey: ["just-announced", citySlug, since.slice(0, 13), !!weights],
    staleTime: 30 * 60 * 1000,
    enabled: !!citySlug && weightsReady,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any)
        .from("mv_list_events")
        .select("*")
        .eq("venue_city_slug", citySlug)
        .eq("is_service", false)
        .not("name", "imatch", NON_CONCERT_PATTERN)
        .gte("event_date", new Date().toISOString())
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(40);
      // Por fecha de alta y, en España, primero lo que más busca la gente (spainPriority)
      const now = new Date();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = pickJustAnnounced((data || []) as any[], {
        since,
        limit: 40,
        createdAt: (r) => r.created_at,
        key: (r) => r.artist_name || r.name || r.id,
      });
      return rows
        .map((r, i) => ({ r, i, p: spainPriority(r, now, weights ?? null) }))
        .sort((a, b) => b.p - a.p || a.i - b.i)
        .slice(0, limit)
        .map((x) => x.r);
    },
  });

  if (!data.length) return null;
  const en = locale === "en";
  return (
    <section aria-labelledby="just-announced-heading" className="mt-10">
      <h2 id="just-announced-heading" className="text-lg font-semibold mb-1">
        {en ? `Just announced in ${cityName}` : `Recién anunciados en ${cityName}`}
      </h2>
      <p className="text-sm text-muted-foreground mb-3">
        {en ? "Concerts and festivals added in the last two weeks" : "Conciertos y festivales añadidos en las dos últimas semanas"}
      </p>
      <div className="md:hidden space-y-0 -mx-4">
        {data.map((event) => (
          <EventListCard key={event.id} event={event} />
        ))}
      </div>
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">
        {data.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </section>
  );
};

export default JustAnnounced;
