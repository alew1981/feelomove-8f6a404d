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

// Featured cities for display order
const FEATURED_CITIES = ['Barcelona', 'Madrid', 'Valencia', 'Sevilla'];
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
  const { data: concerts = [], isLoading: loadingConcerts } = useQuery({
    queryKey: ["home-concerts-newest"],
    queryFn: async () => {
      const supabase = await getSupabase();
      // First get the newest event IDs from tm_tbl_events
      const { data: newestEvents } = await supabase
        .from('tm_tbl_events')
        .select('id')
        .neq('event_type', 'festival')
        .eq('is_package', false)
        .eq('is_transport', false)
        .gte('event_date', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (!newestEvents?.length) return [];
      
      // Then fetch the card data for these IDs
      const { data } = await supabase
        .from('mv_concerts_cards')
        .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
        .in('id', newestEvents.map(e => e.id));
      
      // Maintain the order from tm_tbl_events (newest first)
      const idOrder = newestEvents.map(e => e.id);
      return (data || []).sort((a: any, b: any) => 
        idOrder.indexOf(a.id) - idOrder.indexOf(b.id)
      );
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch festivals - ordered by newest first (created_at descending)
  const { data: festivals = [], isLoading: loadingFestivals } = useQuery({
    queryKey: ["home-festivals-newest"],
    queryFn: async () => {
      const supabase = await getSupabase();
      // First get the newest festival IDs from tm_tbl_events
      const { data: newestFestivals } = await supabase
        .from('tm_tbl_events')
        .select('id')
        .eq('event_type', 'festival')
        .eq('is_package', false)
        .eq('is_transport', false)
        .gte('event_date', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (!newestFestivals?.length) return [];
      
      // Then fetch the card data for these IDs
      const { data } = await supabase
        .from('mv_festivals_cards')
        .select('*').not("name", "imatch", NON_CONCERT_PATTERN)
        .in('id', newestFestivals.map(e => e.id));
      
      // Maintain the order from tm_tbl_events (newest first)
      const idOrder = newestFestivals.map(e => e.id);
      return (data || []).sort((a: any, b: any) => 
        idOrder.indexOf(a.id) - idOrder.indexOf(b.id)
      );
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch destinations
  const { data: destinations = [], isLoading: loadingDestinations } = useQuery({
    queryKey: ["home-destinations"],
    queryFn: async () => {
      const supabase = await getSupabase();
      const { data } = await supabase
        .from('mv_destinations_cards')
        .select('*')
        .order('event_count', { ascending: false })
        .limit(4);
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch artists with graceful MV error handling
  const { data: artists = [], isLoading: loadingArtists } = useQuery({
    queryKey: ["home-artists"],
    queryFn: async () => {
      try {
        const supabase = await getSupabase();
        const { data, error } = await supabase
          .from('mv_attractions')
          .select('*')
          .order('event_count', { ascending: false })
          .limit(4);
        
        if (error) {
          console.warn('mv_attractions unavailable (MV may be refreshing):', error.message);
          return [];
        }
        return data || [];
      } catch (error) {
        console.warn('Error fetching home artists:', error);
        return [];
      }
    },
    retry: 1,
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

  const isLoading = loadingConcerts || loadingFestivals || loadingFeatured;

  // All events for city sections
  const allEvents = [...concerts, ...festivals];

  // City events - ensure minimum of 4 events for Valencia and Sevilla
  const cityEvents: Record<string, any[]> = {};
  FEATURED_CITIES.forEach(city => {
    const cityEventsList = allEvents
      .filter(e => e.venue_city?.toLowerCase() === city.toLowerCase())
      .slice(0, 4);
    
    // If Valencia or Sevilla have fewer than 4 events, fill with other upcoming events
    if ((city === 'Valencia' || city === 'Sevilla') && cityEventsList.length < 4) {
      const remaining = allEvents
        .filter(e => !cityEventsList.includes(e))
        .slice(0, 4 - cityEventsList.length);
      cityEvents[city] = [...cityEventsList, ...remaining];
    } else {
      cityEvents[city] = cityEventsList;
    }
  });

  // Events with hotels
  const eventsWithHotels = allEvents.slice(0, 4);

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

      <main className="container mx-auto px-4 py-8 md:py-12 space-y-16">
        {/* Confianza: entradas oficiales vía Ticketmaster + ventajas de reservar aquí */}
        <TrustBenefits />

        {/* Feelomove + love - Featured Events */}
        <section aria-labelledby="featured-heading">
           <div className="flex items-center justify-between mb-8">
            <div>
              <h2 id="featured-heading" className="text-3xl font-bold mb-1 flex items-center gap-2">
                {locale === 'en' ? 'Just announced' : 'Recién anunciados'}
                <Heart className="h-5 w-5 text-accent fill-accent" aria-hidden="true" />
              </h2>
              <p className="text-muted-foreground">{locale === 'en' ? 'The latest concerts and festivals added to feelomove+' : 'Los últimos conciertos y festivales que hemos añadido'}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 id="festivals-heading" className="text-3xl font-bold mb-2">{t('Festivales de Música en España y Europa')}</h2>
              <p className="text-muted-foreground">{t('Los mejores festivales con hoteles cerca del recinto')}</p>
            </div>
            <Link to={localePath("/festivales")} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Ver todos los festivales de música')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : festivals && festivals.length > 0 ? (
              festivals.slice(0, 8).map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            ) : (
              <p className="text-muted-foreground col-span-4">{t('No hay festivales próximos')}</p>
            )}
          </div>
        </section>

        {/* City-specific sections */}
        {FEATURED_CITIES.map((city) => (
          <section key={city} aria-labelledby={`city-${city.toLowerCase()}-heading`}>
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 id={`city-${city.toLowerCase()}-heading`} className="text-3xl font-bold mb-2">
                  {locale === 'en' ? `Concerts & Festivals in ${city}` : `Conciertos y Festivales en ${city}`}
                </h2>
                <p className="text-muted-foreground">
                  {locale === 'en' ? `Tickets and hotels for events in ${city}` : `Entradas y hoteles para eventos en ${city}`}
                </p>
              </div>
              <Link to={localePath(`/destinos/${city.toLowerCase().replace(/\s+/g, '-')}`)} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={locale === 'en' ? `See all events in ${city}` : `Ver todos los eventos en ${city}`}>
                {t('Ver todos')} →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
              ) : cityEvents[city] && cityEvents[city].length > 0 ? (
                cityEvents[city].map((event: any) => (
                  <EventCard key={event.id} event={event} />
                ))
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
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 id="concerts-heading" className="text-3xl font-bold mb-2">{t('Conciertos en España y Europa')} {SEASON}</h2>
              <p className="text-muted-foreground">{t('Compra entradas para los conciertos más esperados')}</p>
            </div>
            <Link to={localePath("/conciertos")} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Ver todos los conciertos en España y Europa')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : (
              concerts.slice(0, 6).map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            )}
          </div>
        </section>


        {/* Eventos con Hotel */}
        <section aria-labelledby="hotels-heading">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 id="hotels-heading" className="text-3xl font-bold mb-2">{t('Hoteles para Festivales y Conciertos')}</h2>
              <p className="text-muted-foreground">{t('Paquetes de entradas + alojamiento cerca del evento')}</p>
            </div>
            <Link to={localePath("/conciertos")} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Ver paquetes de eventos con hotel')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)
            ) : (
              eventsWithHotels.map((event: any) => (
                <EventCard key={event.id} event={event} />
              ))
            )}
          </div>
        </section>

        {/* Destinos Populares */}
        <section aria-labelledby="destinations-heading">
          <div className="flex items-center justify-between mb-8">
            <h2 id="destinations-heading" className="text-3xl font-bold">{t('Ciudades con Eventos Musicales')}</h2>
            <Link to={localePath("/destinos")} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Ver todos los destinos con eventos')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
                  to={`/destinos/${destination.city_slug || encodeURIComponent((destination.city_name || '').toLowerCase().replace(/\s+/g, '-'))}`}
                  className="group block"
                >
                  <Card className="overflow-hidden h-64 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full" style={{ aspectRatio: '16 / 10' }}>
                      <img
                        src={getOptimizedCardImage(destination.sample_image_url)}
                        srcSet={generateCardSrcSet(destination.sample_image_url)}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        alt={`Conciertos y festivales en ${destination.city_name} - ${destination.event_count} eventos disponibles`}
                        loading="lazy"
                        width={450}
                        height={281}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-6">
                        <h3 className="text-2xl font-bold text-white mb-2">{destination.city_name}</h3>
                        <Badge className="bg-accent text-accent-foreground">
                          {destination.event_count} eventos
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
          <div className="flex items-center justify-between mb-8">
            <h2 id="artists-heading" className="text-3xl font-bold">{t('Artistas en Gira por España y Europa')}</h2>
            <Link to={localePath("/artistas")} className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Ver todos los artistas con conciertos')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="h-64 animate-pulse bg-muted" />
              ))
            ) : (
              artists.map((artist: any) => (
                <Link
                  key={artist.attraction_id}
                  to={`/conciertos/${artist.attraction_slug}`}
                  className="group block"
                >
                  <Card className="overflow-hidden h-64 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full">
                      <img
                        src={artist.sample_image_url || "/placeholder.svg"}
                        alt={`${artist.attraction_name} - ${artist.event_count} conciertos en España y Europa`}
                        width={450}
                        height={281}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-6">
                        <h3 className="text-2xl font-bold text-white mb-2">{artist.attraction_name}</h3>
                        <Badge className="bg-accent text-accent-foreground">
                          {artist.event_count} eventos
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
          <div className="flex items-center justify-between mb-8">
            <h2 id="genres-heading" className="text-3xl font-bold">{t('Géneros Musicales')}</h2>
            <Link to="/musica" className="text-foreground hover:text-accent hover:underline font-medium transition-colors" aria-label={t('Explorar todos los géneros musicales')}>
              {t('Ver todos')} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="h-48 animate-pulse bg-muted" />
              ))
            ) : (
              genres.map((genre: any) => (
                <Link
                  key={genre.genre_id}
                  to={`/generos/${encodeURIComponent(genre.genre_name || '')}`}
                  className="group block"
                >
                  <Card className="overflow-hidden h-48 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border-2 border-accent/20">
                    <div className="relative h-full">
                      {genre.sample_image_url ? (
                        <img
                          src={genre.sample_image_url}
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
                      <div className="absolute bottom-0 left-0 right-0 p-6">
                        <h3 className="text-xl font-bold text-white mb-1">{genre.genre_name}</h3>
                        <p className="text-white/80 text-sm">{genre.event_count} eventos</p>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* SEO Content Section - Contenido para eliminar Thin Content */}
        <section className="mt-20 pt-16 pb-8 border-t border-border bg-muted/30" aria-labelledby="seo-content-heading">
          <div className="max-w-4xl mx-auto">
            <h2 id="seo-content-heading" className="text-2xl md:text-3xl font-bold mb-8 text-foreground">
              {t('La forma más inteligente de vivir la música en España y Europa')}
            </h2>
            <div className="space-y-6 text-base md:text-lg leading-relaxed text-muted-foreground">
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
                segura y puntual. Descubre la forma más inteligente de viajar a tus eventos musicales favoritos en 2025.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      </div>
    </>
  );
};

export default Index;
