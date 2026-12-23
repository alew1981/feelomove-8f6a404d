import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Plane, BedDouble } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SEOHead } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/track";
import { formatEur } from "@/lib/packPricing";
import {
  FESTIVALS_SPAIN_FAQ,
  FESTIVALS_SPAIN_INTRO,
  FESTIVALS_SPAIN_PATH,
  FESTIVALS_SPAIN_SEO,
  fetchFestivalCards,
  festivalDates,
  festivalsSpainJsonLd,
} from "@/lib/festivalsSpain";

const BASE = "https://feelomove.com";

/** /en/festivals-in-spain-2027: EN only, for European visitors */
const FestivalsSpain = () => {
  const { data: cards = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["festivals-in-spain"],
    queryFn: () => fetchFestivalCards(supabase),
    staleTime: 60 * 60 * 1000,
    retry: 2,
  });

  return (
    <>
      <SEOHead
        title={FESTIVALS_SPAIN_SEO.title}
        description={FESTIVALS_SPAIN_SEO.description}
        canonical={`${BASE}${FESTIVALS_SPAIN_PATH}`}
        enOnly
        jsonLd={cards.length ? festivalsSpainJsonLd(cards, BASE) : undefined}
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="container mx-auto px-4 py-8 mt-16 max-w-4xl">
          <nav aria-label="breadcrumb" className="text-sm text-muted-foreground mb-3">
            <Link to="/en" className="hover:underline">Home</Link> › <Link to="/en/festivals" className="hover:underline">Festivals</Link>
          </nav>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight mb-3">{FESTIVALS_SPAIN_SEO.h1}</h1>
          <p className="text-muted-foreground mb-8">{FESTIVALS_SPAIN_INTRO}</p>

          {isLoading ? (
            <ul className="grid gap-4 sm:grid-cols-2" aria-hidden>
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="h-48 rounded-2xl bg-muted animate-pulse" />
              ))}
            </ul>
          ) : isError ? (
            <p className="text-muted-foreground">
              We couldn't load the festivals right now.{" "}
              <button type="button" onClick={() => refetch()} className="font-medium text-foreground underline">Try again</button>
            </p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {cards.map((c) => (
                <li key={c.key} className="rounded-2xl border-2 border-border p-4 flex flex-col">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{c.genre}</p>
                  <h2 className="text-xl font-black leading-snug mb-2">{c.name}</h2>
                  <p className="text-sm flex items-center gap-1.5"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden />{festivalDates(c.start, c.end)}</p>
                  <p className="text-sm flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden />{c.city}</p>
                  <p className="text-sm flex items-center gap-1.5 text-muted-foreground"><Plane className="h-4 w-4 shrink-0" aria-hidden />Nearest airport: {c.airport}</p>
                  {c.hotelFrom ? (
                    <p className="text-sm flex items-center gap-1.5 mt-1"><BedDouble className="h-4 w-4 shrink-0" aria-hidden />Hotels from <strong>{formatEur(c.hotelFrom, "en")}</strong> a night</p>
                  ) : null}
                  <Link
                    to={c.href}
                    onClick={() => track("click_festival_card", { festival: c.key, destination: c.href })}
                    className="mt-4 self-start h-11 px-5 rounded-full bg-foreground text-background inline-flex items-center font-bold text-sm"
                  >
                    {c.ticketmaster ? "Tickets & where to stay" : "Where to stay"}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <section className="mt-12" aria-labelledby="festivals-faq">
            <h2 id="festivals-faq" className="text-2xl font-black mb-3">Frequently asked questions</h2>
            {FESTIVALS_SPAIN_FAQ.map((f) => (
              <details key={f.q} className="border-t border-border py-3">
                <summary className="font-bold cursor-pointer">{f.q}</summary>
                <p className="text-muted-foreground mt-2">{f.a}</p>
              </details>
            ))}
          </section>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default FestivalsSpain;
