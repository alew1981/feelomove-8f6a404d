import { useQuery } from "@tanstack/react-query";
import { Plane } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/track";
import { formatEur } from "@/lib/packPricing";
import {
  type VenueTravelRow,
  VENUE_TRAVEL_COLUMNS,
  showTravelBlock,
  travelFaq,
  travelFaqLd,
  travelPackFrom,
  travelSections,
} from "@/lib/venueTravel";

/** Row of v_event_venue_travel for the event (EN pages only) */
export function useVenueTravel(eventId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ["venue-travel", eventId],
    queryFn: async () => {
      // The view is not in the generated Supabase types yet
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("v_event_venue_travel")
        .select(VENUE_TRAVEL_COLUMNS)
        .eq("event_id", eventId)
        .maybeSingle();
      if (error) throw error;
      return (data || null) as VenueTravelRow | null;
    },
    enabled: !!eventId && enabled,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}

/** "Coming from abroad": above the hotels on EN pages of events in Spain */
const VenueTravelBlock = ({
  eventId,
  minTicket,
  minRoom,
}: {
  eventId?: string | null;
  minTicket?: number | null;
  minRoom?: number | null;
}) => {
  const { data: row } = useVenueTravel(eventId);
  if (!showTravelBlock(row)) return null;
  const sections = travelSections(row);
  const faq = travelFaq(row);
  const pack = travelPackFrom(minTicket, minRoom);

  return (
    <section aria-labelledby="travel-heading" className="rounded-2xl border-2 border-border p-4 mb-6">
      <h2 id="travel-heading" className="font-black text-lg leading-snug flex items-start gap-2 mb-3">
        <Plane className="h-5 w-5 mt-0.5 shrink-0" aria-hidden />
        Coming from abroad?
      </h2>
      <dl className="space-y-3 text-sm">
        {sections.map((s) => (
          <div key={s.key}>
            <dt className="font-bold text-foreground">{s.title}</dt>
            <dd className="text-muted-foreground">{s.text}</dd>
          </div>
        ))}
      </dl>
      {pack ? (
        <p className="mt-4 text-sm">
          Ticket + 1 hotel night from <strong className="text-foreground">{formatEur(pack, "en")}</strong> per person
          <span className="text-muted-foreground"> (2 people sharing a room, travel not included)</span>
        </p>
      ) : null}
      <a
        href="#hotels-list"
        onClick={(e) => {
          e.preventDefault();
          track("click_travel_block", { event_id: eventId, venue: row.venue_name, pack_from: pack });
          document.getElementById("hotels-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        className="mt-3 inline-flex h-11 px-5 rounded-full bg-foreground text-background items-center font-bold text-sm"
      >
        See hotels near the venue
      </a>
      {faq.length > 0 && (
        <div className="mt-5">
          <h3 className="font-bold mb-2">Travel FAQ</h3>
          {faq.map((f) => (
            <details key={f.q} className="border-t border-border py-2 text-sm">
              <summary className="font-medium cursor-pointer">{f.q}</summary>
              <p className="text-muted-foreground mt-1">{f.a}</p>
            </details>
          ))}
          <script
            type="application/ld+json"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: travelFaqLd(faq) }).replace(/</g, "\\u003c"),
            }}
          />
        </div>
      )}
    </section>
  );
};

export default VenueTravelBlock;
