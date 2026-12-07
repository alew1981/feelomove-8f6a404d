import ListFilters from "@/components/ListFilters";
import { fetchAll } from "@/lib/fetchAll";
import { useListFilters } from "@/hooks/useListFilters";
import { useCountryCounts } from "@/hooks/useCountryCounts";
import { countryOfEvent, isVipEvent, matchesListFilters, monthOptions, sortList, uniqueSorted, type ListAccessors } from "@/lib/listFilters";
import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Breadcrumbs from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import PageHero from "@/components/PageHero";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import EventListCard, { EventListCardSkeleton } from "@/components/EventListCard";

import { useInView } from "react-intersection-observer";
import { SEOHead } from "@/components/SEOHead";
import { useTranslation } from "@/hooks/useTranslation";
import { usePageState } from "@/hooks/usePageState";

const Conciertos = () => {
  const { t, locale } = useTranslation();
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "recent" });
  const f = filters.values;
  const [displayCount, setDisplayCount] = usePageState<number>("displayCount", 30);

  const { ref: loadMoreRef, inView } = useInView({ threshold: 0 });

  // Fetch conciertos from mv_concerts_cards (includes updated_at and on_sale_date)
  const { data: events, isLoading } = useQuery({
    // Solo los eventos del país elegido (no los ~6.000 de golpe): menos carga para la BD y el móvil
    queryKey: ["conciertos", f.country],
    queryFn: async () => {
      const now = new Date().toISOString();
      const data = await fetchAll((from, to) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let q = (supabase as any)
          .from("mv_concerts_cards")
          .select("*")
          .gte("event_date", now);
        if (f.country !== "all") q = q.eq("country_code", f.country);
        return q
          .order("event_date", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to);
      });
      
      // Centralized filter: exclude technical/service events
      const excludedKeywords = [
        "parking", "ticketless", "upgrade", "voucher", "shuttle", "transfer",
        "transporte", "servicio de autobus", "plaza de parking", "hotel package",
        "paquetes vip", "vip packages", "vip package", "autobus", "bus +", "+ bus"
      ];
      const normalizeText = (text: string) => 
        text?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") || "";
      
      const filtered = (data || []).filter(event => {
        const name = normalizeText(event.name || "");
        const artist = normalizeText(event.artist_name || "");
        const combined = `${name} ${artist}`;
        return !excludedKeywords.some(kw => combined.includes(kw));
      });

      // Sort by created_at DESC (most recently created/added first)
      return filtered.sort((a, b) => {
        const dateA = (a as any).created_at ? new Date((a as any).created_at).getTime() : 0;
        const dateB = (b as any).created_at ? new Date((b as any).created_at).getTime() : 0;
        return dateB - dateA;
      });
    }
  });

  // Get first event image for hero
  const heroImage = events?.[0]?.image_large_url || events?.[0]?.image_standard_url;

  // Opciones de filtro (las de ciudad dependen del país elegido)
  const inCountry = useMemo(
    () => (events || []).filter((e: any) => f.country === "all" || countryOfEvent(e) === f.country),
    [events, f.country],
  );
  const { data: countries = [] } = useCountryCounts(["mv_concerts_cards"]);
  const cities = useMemo(() => uniqueSorted(inCountry.map((e: any) => e.venue_city)), [inCountry]);
  const genres = useMemo(() => uniqueSorted(inCountry.map((e: any) => e.genre)), [inCountry]);
  const artists = useMemo(() => uniqueSorted(inCountry.map((e: any) => e.artist_name)), [inCountry]);
  const monthYearOptions = useMemo(() => monthOptions(inCountry.map((e: any) => e.event_date), locale), [inCountry, locale]);

  const accessors: ListAccessors<any> = {
    text: (e) => [e.name, e.venue_city, e.artist_name],
    country: countryOfEvent,
    city: (e) => e.venue_city,
    genre: (e) => e.genre,
    artists: (e) => [e.artist_name],
    date: (e) => e.event_date,
    price: (e) => e.price_min_incl_fees,
    soldOut: (e) => e.sold_out,
    vip: isVipEvent,
    created: (e) => (e.created_at ? new Date(e.created_at).getTime() : 0),
  };

  // Filtrar y ordenar (el orden por defecto, "Añadidos recientemente", es el de la consulta)
  const filteredAndSortedEvents = useMemo(() => {
    if (!events) return [];
    const filtered = events.filter((e: any) => matchesListFilters(e, f, accessors));
    return f.sort === "recent" ? filtered : sortList(filtered, f.sort, accessors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, f]);

  // Al cambiar filtros, volver a mostrar desde el principio
  // (no en la primera carga, para conservar "Ver más" al volver atrás)
  const firstFilters = useRef(true);
  useEffect(() => {
    if (firstFilters.current) { firstFilters.current = false; return; }
    setDisplayCount(30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  // Display only the first displayCount events
  const displayedEvents = useMemo(() => {
    return filteredAndSortedEvents.slice(0, displayCount);
  }, [filteredAndSortedEvents, displayCount]);

  // Load more when scrolling to bottom
  useEffect(() => {
    if (inView && displayedEvents.length < filteredAndSortedEvents.length) {
      setDisplayCount(prev => Math.min(prev + 30, filteredAndSortedEvents.length));
    }
  }, [inView, displayedEvents.length, filteredAndSortedEvents.length]);

  // Generate JSON-LD for concerts list (ItemList with complete Event objects for Google)
  const jsonLd = events && events.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": locale === 'en' ? "Concerts in Spain and Europe 2026" : "Conciertos en España y Europa 2026",
    "description": locale === 'en' ? "List of concerts and music events in Spain and Europe. Buy tickets and book hotels." : "Listado de conciertos y eventos musicales en España y Europa. Compra entradas y reserva hotel.",
    "url": "https://feelomove.com/conciertos",
    "numberOfItems": events.length,
    "itemListElement": events.slice(0, 20).filter(e => e.event_date && !e.event_date.startsWith('9999')).map((event, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "MusicEvent",
        "name": event.name,
        "description": locale === 'en'
          ? `Concert of ${event.artist_name || event.name} in ${event.venue_city}. Buy tickets and book a nearby hotel.`
          : `Concierto de ${event.artist_name || event.name} en ${event.venue_city}. Compra entradas y reserva hotel cercano.`,
        "startDate": event.event_date,
        "endDate": event.event_date,
        "eventStatus": event.sold_out ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "url": `https://feelomove.com/${locale === 'en' ? 'en/tickets' : 'conciertos'}/${event.slug || event.id}`,
        "image": [event.image_large_url || event.image_standard_url || "https://feelomove.com/og-image.jpg"],
        "location": {
          "@type": "Place",
          "name": event.venue_name || (locale === 'en' ? "Event venue" : "Recinto del evento"),
          "address": {
            "@type": "PostalAddress",
            "streetAddress": event.venue_name || "",
            "addressLocality": event.venue_city
          }
        },
        "organizer": {
          "@type": "Organization",
          "name": "FEELOMOVE+",
          "url": "https://feelomove.com"
        },
        "offers": {
          "@type": "Offer",
          "url": `https://feelomove.com/${locale === 'en' ? 'en/tickets' : 'conciertos'}/${event.slug || event.id}`,
          ...(event.price_min_incl_fees != null && { "price": event.price_min_incl_fees }),
          "priceCurrency": event.currency || "EUR",
          "availability": event.sold_out ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
          ...(event.on_sale_date && { "validFrom": event.on_sale_date })
        },
        "performer": {
          "@type": "MusicGroup",
          "name": event.artist_name || event.name
        }
      }
    }))
  } : null;

  return (
    <>
      <SEOHead
        title={locale === 'en' ? "Concerts in Spain and Europe 2026 — Tickets & Hotels" : "Conciertos en España y Europa 2026 — Entradas y Hotel"}
        description={locale === 'en' ? "All concerts in Spain and Europe 2026. Tickets for Madrid, Barcelona, Amsterdam, Valencia and more. Book tickets + hotel at FEELOMOVE+." : "Todos los conciertos en España y Europa 2026. Entradas para Madrid, Barcelona, Ámsterdam, Valencia y más. Reserva entrada + hotel en FEELOMOVE+."}
        canonical={locale === 'en' ? "/en/tickets" : "/conciertos"}
        keywords={locale === 'en' ? "concerts spain 2026, concert tickets madrid, concerts barcelona, rock pop indie" : "conciertos españa 2026, entradas conciertos madrid, conciertos barcelona, rock pop indie"}
        pageType="CollectionPage"
        jsonLd={jsonLd || undefined}
        breadcrumbs={[
          { name: t("Inicio"), url: "/" },
          { name: t("Conciertos") }
        ]}
      />
      
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-4 md:py-8 mt-16">
          
          {/* Breadcrumbs - hidden on mobile */}
          <div className="hidden md:block mb-4">
            <Breadcrumbs />
          </div>
          
          {/* Hero Image - hidden on mobile for faster content access */}
          <div className="hidden md:block">
            <PageHero 
              title={t("Conciertos en España y Europa")} 
              subtitle={t("Entradas y hoteles para los mejores conciertos")}
              imageUrl={heroImage} 
              priority={true}
            />
          </div>
          
          {/* Mobile Header - compact */}
          <div className="md:hidden mb-3">
            <h1 className="text-xl font-bold text-foreground">{t("Conciertos en España y Europa")}</h1>
            <p className="text-sm text-muted-foreground">{filteredAndSortedEvents.length} {t("conciertos disponibles")}</p>
          </div>

          {/* Desktop H2 */}
          <h2 className="hidden md:block text-2xl font-semibold text-foreground mt-6 mb-4">
            {t("Próximos eventos y conciertos destacados en España y Europa")}
          </h2>
          
          {/* Description - desktop only */}
          <div className="hidden md:block prose prose-lg max-w-none mb-6" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 80px' }}>
            <p className="text-muted-foreground leading-relaxed">
              {t("Descubre todos los conciertos en España y Europa. Desde rock y pop hasta indie y electrónica. Encuentra tu concierto perfecto y reserva hotel en la misma ciudad.")}
            </p>
          </div>

          <ListFilters
            state={filters}
            countries={countries}
            eventCities={inCountry.map((e: any) => e.venue_city)}
            cities={cities}
            genres={genres}
            artists={artists}
            months={monthYearOptions}
            sortOptions={["recent", "date-asc", "price-asc", "price-desc"]}
            showVip
            searchPlaceholder={t("Buscar artista, ciudad...")}
          />

          {/* Events - Mobile List / Desktop Grid */}
          {isLoading ? (
            <>
              {/* Mobile List Skeleton */}
              <div className="md:hidden space-y-0">
                {[...Array(6)].map((_, i) => (
                  <EventListCardSkeleton key={i} />
                ))}
              </div>
              {/* Desktop Grid Skeleton */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => (
                  <EventCardSkeleton key={i} />
                ))}
              </div>
            </>
          ) : filteredAndSortedEvents.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-xl text-muted-foreground mb-4">{t("No se encontraron conciertos")}</p>
              <p className="text-muted-foreground">{t("Prueba ajustando los filtros o la búsqueda")}</p>
            </div>
          ) : (
            <>
              {/* Mobile: Compact List View */}
              <div className="md:hidden -mx-4">
                {displayedEvents.map((event, index) => (
                  <EventListCard key={event.id} event={event} priority={index < 6} />
                ))}
              </div>

              {/* Desktop: Grid View */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                {displayedEvents.map((event, index) => (
                  <EventCard key={event.id} event={event} priority={index < 4} />
                ))}
              </div>
              
              {/* Infinite Scroll Loader */}
              {displayedEvents.length < filteredAndSortedEvents.length && (
                <div ref={loadMoreRef} className="flex justify-center items-center py-12">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
                    <p className="text-sm text-muted-foreground">{t("Cargando más conciertos...")}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <Footer />
      </div>
    </>
  );
};

export default Conciertos;
