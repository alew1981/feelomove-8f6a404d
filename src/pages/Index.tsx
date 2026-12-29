import { SEASON } from "@/lib/season";
import { PresalesStrip } from "@/components/Presales";
import { useQuery } from "@tanstack/react-query";
import TrustBenefits from "@/components/TrustBenefits";
import { getSupabase } from "@/integrations/supabase/lazyClient";
import { Link } from "react-router-dom";
import { SEOHead } from "@/components/SEOHead";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Footer from "@/components/Footer";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Heart } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptimizedCardImage, generateCardSrcSet } from "@/lib/imagekitUtils";
import { useTranslation } from "@/hooks/useTranslation";
import { NON_CONCERT_PATTERN } from "@/lib/nonConcert";
import { justAnnouncedSince, spainPriority } from "@/lib/justAnnounced";
import { useDemandWeights } from "@/hooks/useDemandWeights";
import { cityLabel } from "@/lib/cityNames";
import HomeRow from "@/components/HomeRow";
import { usePackMap } from "@/lib/listPack";
import { useState } from "react";

// Featured cities for display order
const FEATURED_CITIES = ['Barcelona', 'Madrid', 'Valencia', 'Sevilla'];
// A failed or slow query retries before the page gives up, and then offers a retry
// instead of saying there are no events.
const HOME_RETRY = { retry: 3, retryDelay: (attempt: number) => Math.min(1000 * 2 ** attempt, 8000) };
// Fallback filter if there is no tour content: names that are not artists
const HOME_NON_ARTIST_PATTERN = '(parking|fast track|koncert|park lane|premium|lounge|upgrade)';
// A broken photo leaves the card's dark gradient instead of the browser's broken-image icon
const hideBrokenImage = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.visibility = 'hidden';
};

const Index = () => {
  const { t, localePath, locale } = useTranslation();
  // Fetch featured events - newest by creation date from both concerts and festivals
  const { data: demandWeights, isFetched: weightsReady } = useDemandWeights();
  const { data: featuredEvents = [], isLoading: loadingFeatured } = useQuery({
    queryKey: ["home-featured-newest", !!demandWeights],
    enabled: weightsReady,
    queryFn: async () => {
      const supabase = await getSupabase();
      // "Recién anunciados": altas de los últimos 14 días (justAnnouncedSince), una por artista.
      // Orden (spainPriority): España, 3-6 meses antes del concierto y demanda real de Search Console
      // por género, ciudad y artista (an_demand_weights, cada noche); a igualdad, la alta más reciente.
      const newest = (since?: string) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let q = (supabase as any)
          .from('mv_list_events')
          .select('id, is_festival, artist_name, name, genre, country_code, venue_city, event_date, created_at')
          .eq('is_service', false)
          .not('name', 'imatch', NON_CONCERT_PATTERN)
          .gte('event_date', new Date().toISOString());
        if (since) q = q.gte('created_at', since);
        return q.order('created_at', { ascending: false }).limit(300);
      };
      let { data: newestRows } = await newest(justAnnouncedSince());
      if ((newestRows?.length || 0) < 4) ({ data: newestRows } = await newest());
      if (!newestRows?.length) return [];
      const now = new Date();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ranked = [...(newestRows as any[])].sort((a, b) => spainPriority(b, now, demandWeights ?? null) - spainPriority(a, now, demandWeights ?? null));
      const seenArtists = new Set<string>();
      const uniqueIds = ranked.filter(e => {
        const artistKey = (e.artist_name || e.name || e.id).toLowerCase();
        if (seenArtists.has(artistKey)) return false;
        seenArtists.add(artistKey);
        return true;
      }).slice(0, 8).map(e => ({ id: e.id, event_type: e.is_festival ? 'festival' : 'concert' }));

      const concertIds = uniqueIds.filter(e => e.event_type !== 'festival').map(e => e.id);
      const festivalIds = uniqueIds.filter(e => e.event_type === 'festival').map(e => e.id);
      
      const [concertsRes, festivalsRes] = await Promise.all([
        concertIds.length ? supabase.from('mv_concerts_cards').select('*').not("name", "imatch", NON_CONCERT_PATTERN).in('id', concertIds) : { data: [] },
        festivalIds.length ? supabase.from('mv_festivals_cards').select('*').not("name", "imatch", NON_CONCERT_PATTERN).in('id', festivalIds) : { data: [] },
      ]);
      
      const all = [...(concertsRes.data || []), ...(festivalsRes.data || [])];
      const idOrder = uniqueIds.map(e => e.id);
      return all.sort((a: any, b: any) => idOrder.indexOf(a.id) - idOrder.indexOf(b.id));
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch concerts - ordered by newest first (created_at descending)
  const { data: concerts = [], isLoading: loadingConcerts, isError: concertsError, refetch: refetchConcerts } = useQuery({
    queryKey: ["home-concerts-newest"],
    queryFn: async () => {
      const supabase = await getSupabase();
      // First get the newest event IDs from tm_tbl_events
      const { data: newestEvents, error: newestError } = await supabase
        .from('tm_tbl_events')
        .select('id')
        .neq('event_type', 'festival')
        .eq('is_package', false)
        .eq('is_transport', false)
        .gte('event_date', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(50);
      if (newestError) throw newestError;
      
      if (!newestEvents?.length) return [];
      
      // Then fetch the card data for these IDs
      const { data, error } = await supabase
        .from('mv_concerts_cards')
        .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
        .in('id', newestEvents.map(e => e.id));
      if (error) throw error;
      
      // Maintain the order from tm_tbl_events (newest first)
      const idOrder = newestEvents.map(e => e.id);
      return (data || []).sort((a: any, b: any) => 
        idOrder.indexOf(a.id) - idOrder.indexOf(b.id)
      );
    },
    ...HOME_RETRY,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch festivals - ordered by newest first (created_at descending)
  const { data: festivals = [], isLoading: loadingFestivals, isError: festivalsError, refetch: refetchFestivals } = useQuery({
    queryKey: ["home-festivals-newest"],
    queryFn: async () => {
      const supabase = await getSupabase();
      // First get the newest festival IDs from tm_tbl_events
      const { data: newestFestivals, error: newestError } = await supabase
        .from('tm_tbl_events')
        .select('id')
        .eq('event_type', 'festival')
        .eq('is_package', false)
        .eq('is_transport', false)
        .gte('event_date', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(20);
      if (newestError) throw newestError;
      
      if (!newestFestivals?.length) return [];
      
      // Then fetch the card data for these IDs
      const { data, error } = await supabase
        .from('mv_festivals_cards')
        .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
        .in('id', newestFestivals.map(e => e.id));
      if (error) throw error;
      
      // Maintain the order from tm_tbl_events (newest first)
      const idOrder = newestFestivals.map(e => e.id);
      return (data || []).sort((a: any, b: any) => 
        idOrder.indexOf(a.id) - idOrder.indexOf(b.id)
      );
    },
    ...HOME_RETRY,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch destinations
  const { data: destinations = [], isLoading: loadingDestinations } = useQuery({
    queryKey: ["home-destinations-es"],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const supabase: any = await getSupabase();
      const { data, error } = await supabase
        .from('mv_destinations_cards')
        .select('*')
        .eq('country_code', 'ES')
        .order('event_count', { ascending: false })
        .limit(4);
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Artists on tour: the tours we have content for (tm_tbl_tour_content), not
  // the biggest mv_attractions rows, which are parkings, fast tracks and venue series.
  const { data: artists = [], isLoading: loadingArtists } = useQuery({
    queryKey: ["home-artists-tours"],
    queryFn: async () => {
      // tm_tbl_tour_content is not in the generated Supabase types yet
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const supabase: any = await getSupabase();
      const { data: tours, error: toursError } = await supabase
        .from('tm_tbl_tour_content')
        .select('artist_slug');
      if (toursError) throw toursError;
      const slugs = (tours || []).map((t: any) => t.artist_slug).filter(Boolean);
      let query = supabase.from('mv_attractions').select('*');
      query = slugs.length
        ? query.in('attraction_slug', slugs)
        : query.not('attraction_name', 'imatch', HOME_NON_ARTIST_PATTERN);
      const { data, error } = await query
        .order('event_count', { ascending: false })
        .limit(4);
      if (error) throw error;
      return data || [];
    },
    ...HOME_RETRY,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch genres - OPTIMIZED: Uses RPC function (1 query instead of 9)
  const { data: genres = [], isLoading: loadingGenres } = useQuery({
    queryKey: ["home-genres"],
    queryFn: async () => {
      const supabase = await getSupabase();
      // Call optimized RPC function that eliminates N+1 query problem
      const { data, error } = await supabase
        .rpc('get_genres_with_sample_images', { p_limit: 4 });
      
      if (error) {
        console.error('Error fetching genres:', error);
        return [];
      }
      
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: cityData, isLoading: loadingCities, isError: citiesError, refetch: refetchCities } = useQuery({
    queryKey: ["home-city-events"],
    queryFn: async () => {
      const supabase = await getSupabase();
      const now = new Date().toISOString();
      const results = await Promise.all([
        ...FEATURED_CITIES.map((city) =>
          supabase
            .from('mv_concerts_cards')
            .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
            .eq('venue_city', city)
            .gte('event_date', now)
            .order('event_date', { ascending: true })
            .limit(4)
        ),
        supabase
          .from('mv_festivals_cards')
          .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
          .in('venue_city', FEATURED_CITIES)
          .gte('event_date', now)
          .order('event_date', { ascending: true })
          .limit(40),
      ]);
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
      const festivalRows = results[results.length - 1].data || [];
      const byCity: Record<string, any[]> = {};
      FEATURED_CITIES.forEach((city, i) => {
        byCity[city] = [...(results[i].data || []), ...festivalRows.filter((e: any) => e.venue_city === city)]
          .sort((a: any, b: any) => String(a.event_date).localeCompare(String(b.event_date)))
          .slice(0, 4);
      });
      return byCity;
    },
    ...HOME_RETRY,
    staleTime: 5 * 60 * 1000,
  });

  const isLoading = loadingConcerts || loadingFestivals || loadingFeatured;
  const retryNote = (onRetry: () => void) => (
    <div className="col-span-full flex flex-wrap items-center gap-3 text-muted-foreground">
      <span>{locale === 'en' ? "We couldn't load these events right now." : 'No hemos podido cargar estos eventos ahora mismo.'}</span>
      <button type="button" onClick={onRetry} className="font-medium text-foreground underline hover:text-accent">
        {locale === 'en' ? 'Try again' : 'Reintentar'}
      </button>
    </div>
  );

  // All events for city sections
  const allEvents = [...concerts, ...festivals];

  // City sections: soonest events of each featured city
  const cityEvents: Record<string, any[]> = cityData || {};

  // Events with hotels
  const eventsWithHotels = allEvents.slice(0, 4);

  // Móvil (fase 2): "+ hotel X/pers." en las filas de la portada (mv_list_packs, ≥5 hoteles)
  const packMap = usePackMap([
    ...featuredEvents, ...festivals.slice(0, 8), ...concerts.slice(0, 8),
    ...FEATURED_CITIES.flatMap((c) => cityEvents[c] || []),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ].map((e: any) => e?.id));
  const [seoOpen, setSeoOpen] = useState(false);
  const es = locale !== 'en';

  // Generate JSON-LD for homepage
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "FEELOMOVE+",
    "url": "https://feelomove.com",
    "description": "Descubre los mejores conciertos y festivales en España y Europa. Compra entradas y reserva hotel en el mismo lugar.",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://feelomove.com/conciertos?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  };

  return (
    <>
      <SEOHead
        title={locale === 'en' ? `Concert Tickets & Music Festivals Spain and Europe ${SEASON}` : `Entradas Conciertos y Festivales España y Europa ${SEASON}`}
        description={locale === 'en' ? `Buy concert and festival tickets in Spain and Europe ${SEASON}. Madrid, Barcelona, Amsterdam and more. Book your hotel near the venue with FEELOMOVE+.` : `Compra entradas para conciertos y festivales en España y Europa ${SEASON}. Madrid, Barcelona, Ámsterdam y más. Reserva también tu hotel cerca del recinto en FEELOMOVE+.`}
        canonical={locale === 'en' ? "https://feelomove.com/en" : "https://feelomove.com/"}
        keywords={locale === 'en' ? `concert tickets spain, festivals spain ${SEASON}, hotels for festivals, music events spain` : `entradas conciertos españa, festivales españa ${SEASON}, hoteles para festivales, transporte conciertos, logística eventos musicales`}
        jsonLd={jsonLd}
        ogImage="https://feelomove.com/og-image.jpg"
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        
        {/* H1 is in Hero component - single H1 per page */}
        
        <Hero />

      <main className="container mx-auto px-4 pt-0 pb-8 md:py-12 space-y-8 md:space-y-16">
        {/* Confianza: entradas oficiales vía Ticketmaster + ventajas de reservar aquí */}
        <TrustBenefits className="max-md:hidden" />
        {/* Móvil: las ventajas en una línea (textos de Contenido) */}
        <ul className="md:hidden -mx-4 px-4 flex gap-2 overflow-x-auto scrollbar-hide text-xs font-semibold" aria-label={es ? 'Por qué reservar con feelomove+' : 'Why book with feelomove+'}>
          {(es
            ? ['Entrada + hotel cerca', 'Precio por persona claro', 'Pago en la web de cada vendedor']
            : ['Ticket + hotel nearby', 'Clear price per person', "Pay on each seller's site"]
          ).map((txt) => (
            <li key={txt} className="shrink-0 flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
              <span className="text-accent-foreground dark:text-accent" aria-hidden="true">✓</span>{txt}
            </li>
          ))}
        </ul>

        {/* Feelomove + love - Featured Events */}
        <section aria-labelledby="featured-heading">
           <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <div>
              <h2 id="featured-heading" className="text-xl md:text-3xl font-bold md:mb-1 flex items-center gap-2">
                {locale === 'en' ? 'Just announced' : 'Recién anunciados'}
                <Heart className="h-5 w-5 text-accent fill-accent" aria-hidden="true" />
              </h2>
              <p className="max-md:hidden text-muted-foreground">{locale === 'en' ? 'The latest concerts and festivals added to feelomove+' : 'Los últimos conciertos y festivales que hemos añadido'}</p>
            </div>
          </div>
          <HomeRow events={featuredEvents} list="home_new" packMap={packMap} priority loading={isLoading && featuredEvents.length === 0} />
          <div className="max-md:hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : featuredEvents && featuredEvents.length > 0 ? (
              featuredEvents.map((event: any, index: number) => (
                <EventCard key={event.id} event={event} priority={index < 4} />
              ))
            ) : (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            )}
          </div>
        </section>

        {/* Radar de preventas: conciertos en España que salen a la venta estos días */}
        <PresalesStrip lang={locale === 'en' ? 'en' : 'es'} />

        {/* Próximos Festivales - moved up */}
        <section aria-labelledby="festivals-heading">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <div>
              <h2 id="festivals-heading" className="text-xl md:text-3xl font-bold md:mb-2">{t('Festivales de Música en España y Europa')}</h2>
              <p className="max-md:hidden text-muted-foreground">{t('Los mejores festivales con hoteles cerca del recinto')}</p>
              {locale === 'en' && (
                <Link to="/en/festivals-in-spain-2027" className="text-sm font-bold underline hover:text-accent">Festivals in Spain 2027: dates, airports and hotels</Link>
              )}
            </div>
            <Link to={localePath("/festivales")} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Ver todos los festivales de música')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <HomeRow events={festivals.slice(0, 8)} list="home_festivals" packMap={packMap} loading={isLoading && festivals.length === 0} />
          <div className="max-md:hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : festivals && festivals.length > 0 ? (
              festivals.slice(0, 8).map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            ) : festivalsError ? (
              retryNote(() => refetchFestivals())
            ) : (
              <p className="text-muted-foreground col-span-4">{t('No hay festivales próximos')}</p>
            )}
          </div>
        </section>

        {/* City-specific sections */}
        {FEATURED_CITIES.map((city) => (
          <section key={city} aria-labelledby={`city-${city.toLowerCase()}-heading`}>
            <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
              <div>
                <h2 id={`city-${city.toLowerCase()}-heading`} className="text-xl md:text-3xl font-bold md:mb-2">
                  {locale === 'en' ? `Concerts & Festivals in ${cityLabel(city, 'en')}` : `Conciertos y Festivales en ${cityLabel(city)}`}
                </h2>
                <p className="max-md:hidden text-muted-foreground">
                  {locale === 'en' ? `Tickets and hotels for events in ${city}` : `Entradas y hoteles para eventos en ${city}`}
                </p>
              </div>
              <Link to={localePath(`/destinos/${city.toLowerCase().replace(/\s+/g, '-')}`)} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={locale === 'en' ? `See all events in ${city}` : `Ver todos los eventos en ${city}`}>
                {t('Ver todos')} →
              </Link>
            </div>
            <HomeRow events={cityEvents[city] || []} list={`home_city_${city.toLowerCase()}`} packMap={packMap} loading={loadingCities} />
          <div className="max-md:hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {loadingCities ? (
                Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
              ) : cityEvents[city] && cityEvents[city].length > 0 ? (
                cityEvents[city].map((event: any) => (
                  <EventCard key={event.id} event={event} />
                ))
              ) : citiesError ? (
                retryNote(() => refetchCities())
              ) : (
                <p className="text-muted-foreground col-span-4">
                  {locale === 'en' ? `No upcoming events in ${city}` : `No hay eventos próximos en ${city}`}
                </p>
              )}
            </div>
          </section>
        ))}

        {/* Próximos Conciertos */}
        <section aria-labelledby="concerts-heading">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <div>
              <h2 id="concerts-heading" className="text-xl md:text-3xl font-bold md:mb-2">{t('Conciertos en España y Europa')} {SEASON}</h2>
              <p className="max-md:hidden text-muted-foreground">{t('Compra entradas para los conciertos más esperados')}</p>
            </div>
            <Link to={localePath("/conciertos")} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Ver todos los conciertos en España y Europa')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <HomeRow events={concerts.slice(0, 8)} list="home_concerts" packMap={packMap} loading={isLoading && concerts.length === 0} />
          <div className="max-md:hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : concertsError && concerts.length === 0 ? (
              retryNote(() => refetchConcerts())
            ) : (
              concerts.slice(0, 6).map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            )}
          </div>
        </section>


        {/* Eventos con Hotel */}
        <section aria-labelledby="hotels-heading" className="max-md:hidden">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <div>
              <h2 id="hotels-heading" className="text-xl md:text-3xl font-bold md:mb-2">{t('Hoteles para Festivales y Conciertos')}</h2>
              <p className="max-md:hidden text-muted-foreground">{locale === 'en' ? 'Your ticket and a hotel near the venue, in one place' : 'Tu entrada y un hotel cerca del recinto, en un solo sitio'}</p>
            </div>
            <Link to={localePath("/conciertos")} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Ver paquetes de eventos con hotel')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : (concertsError || festivalsError) && eventsWithHotels.length === 0 ? (
              retryNote(() => { refetchConcerts(); refetchFestivals(); })
            ) : (
              eventsWithHotels.map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            )}
          </div>
        </section>

        {/* Destinos Populares */}
        <section aria-labelledby="destinations-heading">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <h2 id="destinations-heading" className="text-xl md:text-3xl font-bold">{t('Ciudades con Eventos Musicales')}</h2>
            <Link to={localePath("/destinos")} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Ver todos los destinos con eventos')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:snap-x max-md:scroll-px-4 max-md:scrollbar-hide max-md:-mx-4 max-md:px-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="h-64 overflow-hidden">
                  <Skeleton className="w-full h-full animate-shimmer" />
                </Card>
              ))
            ) : (
              destinations.map((destination: any) => (
                <Link
                  key={destination.city_name}
                  to={localePath(`/destinos/${destination.city_slug || encodeURIComponent((destination.city_name || '').toLowerCase().replace(/\s+/g, '-'))}`)}
                  className="group block max-md:snap-start max-md:shrink-0 max-md:w-[40vw]"
                >
                  <Card className="overflow-hidden h-64 max-md:h-32 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full" style={{ aspectRatio: '16 / 10' }}>
                      <img
                        src={getOptimizedCardImage(destination.sample_image_standard_url || destination.sample_image_url)}
                        srcSet={generateCardSrcSet(destination.sample_image_standard_url || destination.sample_image_url)}
                        onError={hideBrokenImage}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        alt={locale === 'en' ? `Concerts and festivals in ${cityLabel(destination.city_name, 'en')}` : `Conciertos y festivales en ${cityLabel(destination.city_name)}`}
                        loading="lazy"
                        width={450}
                        height={281}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-3 md:p-6">
                        <h3 className="text-base md:text-2xl font-bold text-white mb-1 md:mb-2 leading-tight">{cityLabel(destination.city_name, locale)}</h3>
                        <Badge className="bg-accent text-accent-foreground max-md:text-[11px] max-md:px-2 max-md:py-0">
                          {destination.event_count} {locale === 'en' ? 'events' : 'eventos'}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Artistas */}
        <section aria-labelledby="artists-heading">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <h2 id="artists-heading" className="text-xl md:text-3xl font-bold">{t('Artistas en Gira por España y Europa')}</h2>
            <Link to={localePath("/artistas")} className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Ver todos los artistas con conciertos')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:snap-x max-md:scroll-px-4 max-md:scrollbar-hide max-md:-mx-4 max-md:px-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="h-64 animate-pulse bg-muted" />
              ))
            ) : (
              artists.map((artist: any) => (
                <Link
                  key={artist.attraction_id}
                  to={localePath(`/conciertos/${artist.attraction_slug}`)}
                  className="group block max-md:snap-start max-md:shrink-0 max-md:w-[40vw]"
                >
                  <Card className="overflow-hidden h-64 max-md:h-32 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full">
                      <img
                        src={artist.sample_image_url || artist.sample_image_standard_url || "/placeholder.svg"}
                        onError={hideBrokenImage}
                        alt={`${artist.attraction_name} - ${artist.event_count} conciertos en España y Europa`}
                        width={450}
                        height={281}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-3 md:p-6">
                        <h3 className="text-base md:text-2xl font-bold text-white mb-1 md:mb-2 leading-tight">{artist.attraction_name}</h3>
                        <Badge className="bg-accent text-accent-foreground max-md:text-[11px] max-md:px-2 max-md:py-0">
                          {artist.event_count} {locale === 'en' ? 'events' : 'eventos'}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Géneros */}
        <section aria-labelledby="genres-heading">
          <div className="flex items-center justify-between gap-3 mb-3 md:mb-8">
            <h2 id="genres-heading" className="text-xl md:text-3xl font-bold">{t('Géneros Musicales')}</h2>
            <Link to="/musica" className="shrink-0 text-foreground hover:text-accent hover:underline font-medium transition-colors max-md:text-sm" aria-label={t('Explorar todos los géneros musicales')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-md:flex max-md:gap-3 max-md:overflow-x-auto max-md:snap-x max-md:scroll-px-4 max-md:scrollbar-hide max-md:-mx-4 max-md:px-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="h-48 animate-pulse bg-muted" />
              ))
            ) : (
              genres.map((genre: any) => (
                <Link
                  key={genre.genre_id}
                  to={`/generos/${encodeURIComponent(genre.genre_name || '')}`}
                  className="group block max-md:snap-start max-md:shrink-0 max-md:w-[40vw]"
                >
                  <Card className="overflow-hidden h-48 max-md:h-24 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full">
                      {genre.sample_image_url ? (
                        <img
                          src={genre.sample_image_url}
                          onError={hideBrokenImage}
                          alt={`Eventos de ${genre.genre_name} - ${genre.event_count} conciertos y festivales`}
                          loading="lazy"
                          width={400}
                          height={192}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-accent/20 via-accent/10 to-background" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-3 md:p-6">
                        <h3 className="text-base md:text-xl font-bold text-white mb-1 leading-tight">{genre.genre_name}</h3>
                        <p className="text-white/80 text-sm">{genre.event_count} {locale === 'en' ? 'events' : 'eventos'}</p>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* SEO Content Section - Contenido para eliminar Thin Content */}
        <section className="mt-10 pt-8 md:mt-20 md:pt-16 pb-8 border-t border-border bg-muted/30" aria-labelledby="seo-content-heading">
          <div className="max-w-4xl mx-auto">
            <h2 id="seo-content-heading" className="text-xl md:text-3xl font-bold mb-4 md:mb-8 text-foreground">
              {t('La forma más inteligente de vivir la música en España y Europa')}
            </h2>
            <div className={`relative space-y-6 text-base md:text-lg leading-relaxed text-muted-foreground ${seoOpen ? "" : "max-md:max-h-28 max-md:overflow-hidden"}`}>
              <p>
                En <strong className="text-foreground">FEELOMOVE+</strong> redefinimos la <strong>gestión de movilidad</strong> para 
                que tu única preocupación sea disfrutar del espectáculo. Somos especialistas en conectar a los amantes de la música 
                con los eventos más importantes del país, ofreciendo una solución integral que combina el transporte eficiente 
                con el acceso a los mejores recintos.
              </p>
              <p>
                Entendemos que asistir a un gran evento requiere planificación. Por ello, no solo facilitamos la compra de 
                <strong className="text-foreground"> entradas para conciertos y festivales</strong> en España y Europa, sino que 
                gestionamos el <strong>alojamiento para eventos</strong> de manera estratégica, seleccionando hoteles cercanos 
                a los recintos para reducir tiempos de desplazamiento.
              </p>
              <p>
                Desde la reserva de <strong>hoteles para festivales</strong> hasta soluciones personalizadas de 
                <strong> transporte para conciertos</strong>, en FEELOMOVE+ trabajamos para que la movilidad sea sostenible, 
                segura y puntual. Descubre la forma más inteligente de viajar a tus eventos musicales favoritos.
              </p>
              {!seoOpen && <div className="md:hidden pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-muted to-transparent" />}
            </div>
            {!seoOpen && (
              <button type="button" onClick={() => setSeoOpen(true)} className="md:hidden mt-2 text-sm font-bold underline">
                {es ? 'Leer más' : 'Read more'}
              </button>
            )}
          </div>
        </section>
      </main>

      <Footer />
      </div>
    </>
  );
};

export default Index;
