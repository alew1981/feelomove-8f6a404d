import { useState, useMemo, useEffect } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Breadcrumbs from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";

import { useInView } from "react-intersection-observer";
import ListFilters from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { useCountryCounts } from "@/hooks/useCountryCounts";
import { countryOfEvent, matchesListFilters, monthOptions, sortList, uniqueSorted, type ListAccessors } from "@/lib/listFilters";
import { useTranslation } from "@/hooks/useTranslation";
import { usePageState } from "@/hooks/usePageState";

const Eventos = () => {
  const { t, locale } = useTranslation();
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "date-asc" });
  const f = filters.values;
  const [displayCount, setDisplayCount] = usePageState<number>("displayCount", 30);
  const { ref: loadMoreRef, inView } = useInView({ threshold: 0 });

  // Fetch concerts
  const { data: concerts, isLoading: isLoadingConcerts } = useQuery({
    queryKey: ["all-concerts", f.country],
    queryFn: async () => {
      const now = new Date().toISOString();
      return fetchAll((from, to) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let q = (supabase as any).from("mv_concerts_cards").select("*").gte("event_date", now);
        if (f.country !== "all") q = q.eq("country_code", f.country);
        return q.order("event_date", { ascending: true }).order("id", { ascending: true }).range(from, to);
      });
    }
  });

  // Fetch festivals
  const { data: festivals, isLoading: isLoadingFestivals } = useQuery({
    queryKey: ["all-festivals", f.country],
    queryFn: async () => {
      const now = new Date().toISOString();
      return fetchAll((from, to) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let q = (supabase as any).from("mv_festivals_cards").select("*").gte("event_date", now);
        if (f.country !== "all") q = q.eq("country_code", f.country);
        return q.order("event_date", { ascending: true }).order("id", { ascending: true }).range(from, to);
      });
    }
  });

  const isLoading = isLoadingConcerts || isLoadingFestivals;

  // Combine events
  const events = useMemo(() => {
    const allEvents = [...(concerts || []), ...(festivals || [])];
    return allEvents.sort((a, b) => new Date(a.event_date || 0).getTime() - new Date(b.event_date || 0).getTime());
  }, [concerts, festivals]);

  // Extract unique cities and artists for filters
  const cities = useMemo(() => {
    if (!events) return [];
    const uniqueCities = [...new Set(events.map(e => e.venue_city).filter(Boolean))];
    return uniqueCities.sort() as string[];
  }, [events]);

  const artists = useMemo(() => {
    if (!events) return [];
    const artistSet = new Set<string>();
    events.forEach(event => {
      // For concerts: artist_name, for festivals: main_attraction or attraction_names
      if ('artist_name' in event && event.artist_name) {
        artistSet.add(event.artist_name);
      }
      if ('main_attraction' in event && event.main_attraction) {
        artistSet.add(event.main_attraction);
      }
      if ('attraction_names' in event && event.attraction_names) {
        event.attraction_names.forEach((name: string) => artistSet.add(name));
      }
    });
    return Array.from(artistSet).sort();
  }, [events]);

  const getEventArtist = (e: any) => e.artist_name || e.main_attraction || null;

  // País, ciudades y meses para los filtros (las ciudades dependen del país elegido)
  const { data: countries = [] } = useCountryCounts(["mv_concerts_cards", "mv_festivals_cards"]);
  const inCountry = useMemo(() => (events || []).filter((e: any) => f.country === "all" || countryOfEvent(e) === f.country), [events, f.country]);
  const countryCities = useMemo(() => uniqueSorted(inCountry.map((e: any) => e.venue_city)), [inCountry]);
  const monthOpts = useMemo(() => monthOptions(inCountry.map((e: any) => e.event_date), locale), [inCountry, locale]);

  // Filtrar y ordenar (lógica común a todos los listados)
  const filteredAndSortedEvents = useMemo(() => {
    if (!events) return [];
    const accessors: ListAccessors<any> = {
      text: (e) => [e.name, e.venue_city, getEventArtist(e)],
      country: countryOfEvent,
      city: (e) => e.venue_city,
      artists: (e) => [getEventArtist(e), ...(e.attraction_names || [])],
      date: (e) => e.event_date,
      price: (e) => e.price_min_incl_fees,
      soldOut: (e) => e.sold_out,
    };
    return sortList(events.filter((e: any) => matchesListFilters(e, f, accessors)), f.sort, accessors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, f]);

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

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        
        {/* Header */}
        <div className="mb-6 mt-6">
          <h1 className="text-4xl md:text-5xl font-black text-foreground mb-6">
            {t('Festivales y Conciertos')}
          </h1>
          <div className="mb-8">
            <Breadcrumbs />
          </div>
          <div className="prose prose-lg max-w-none mb-12">
            <p className="text-muted-foreground leading-relaxed">
              {t('Descubre todos los festivales y conciertos en España y Europa. Compra tus entradas y reserva tu hotel en el mismo lugar. Encuentra eventos de todos los géneros y ciudades.')}
            </p>
          </div>
        </div>

        <ListFilters
          state={filters}
          countries={countries}
          eventCities={inCountry.map((e: any) => e.venue_city)}
          cities={countryCities}
          artists={artists}
          months={monthOpts}
          sortOptions={["date-asc", "date-desc", "price-asc", "price-desc"]}
          searchPlaceholder={t('Buscar eventos o artistas...')}
        />

        {/* Events Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <EventCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredAndSortedEvents.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-xl text-muted-foreground mb-4">{t('No se encontraron eventos')}</p>
            <p className="text-muted-foreground">{t('Prueba ajustando los filtros o la búsqueda')}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {displayedEvents.map((event, index) => (
                <div 
                  key={event.id} 
                  className="animate-fade-in" 
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <EventCard event={event} priority={index < 4} />
                </div>
              ))}
            </div>
            
            {/* Infinite Scroll Loader */}
            {displayedEvents.length < filteredAndSortedEvents.length && (
              <div ref={loadMoreRef} className="flex justify-center items-center py-12">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
                  <p className="text-sm text-muted-foreground">{t('Cargando más eventos...')}</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Eventos;