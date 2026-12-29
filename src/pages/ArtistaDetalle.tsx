import { useState, useMemo, useEffect, useLayoutEffect } from "react";
import { fetchAll } from "@/lib/fetchAll";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHero from "@/components/PageHero";
import { SEOHead } from "@/components/SEOHead";
import { SEOText } from "@/components/SEOText";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import { usePackMap } from "@/lib/listPack";
import EventListCard, { EventListCardSkeleton } from "@/components/EventListCard";

import { supabase } from "@/integrations/supabase/client";
import { useInView } from "react-intersection-observer";
import { normalizeSearch } from "@/lib/searchUtils";
import { useAggregationSEO } from "@/hooks/useAggregationSEO";
import { RelatedLinks } from "@/components/RelatedLinks";
import { isNonConcert } from "@/lib/nonConcert";
import { cityLabel } from "@/lib/cityNames";
import ListFilters, { countCountries } from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { countryOfEvent, matchesListFilters, monthOptions, sortList, uniqueSorted, type ListAccessors } from "@/lib/listFilters";
import { useTranslation } from "@/hooks/useTranslation";
import { useArtistContent } from "@/hooks/useArtistContent";
import { useArtistSchema } from "@/hooks/useArtistSchema";
import ArtistRichContent from "@/components/ArtistRichContent";
import { Helmet } from "react-helmet-async";
import ArtistFallbackRedirect from "@/components/ArtistFallbackRedirect";
import { usePageState } from "@/hooks/usePageState";
import ShareButton from "@/components/ShareButton";
import TourCompare, { useTourContent } from "@/components/TourCompare";
import { faqFromSchema, mergedFaqPage, tourFaq, tourText } from "@/lib/tourCompare";

// Helper to generate slug from name (accent-insensitive)
const generateSlug = (name: string): string => {
  return normalizeSearch(name)
    .replace(/&/g, '') // Remove ampersand
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/[^a-z0-9-]/g, '') // Remove special characters
    .replace(/-+/g, '-') // Collapse multiple hyphens
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
};

interface ArtistaDetalleProps {
  slugProp?: string;
}

const ArtistaDetalle = ({ slugProp }: ArtistaDetalleProps) => {
  const { t, locale, localePath } = useTranslation();
  const params = useParams<{ artistSlug?: string; slug?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Priority: prop > :slug > :artistSlug (legacy compatibility)
  const rawSlug = slugProp 
    || params.slug 
    || params.artistSlug 
    || "";
  const artistSlug = rawSlug ? decodeURIComponent(rawSlug).replace(/-+/g, '-') : "";
  
  // CRITICAL SEO: Detect if we're on plural /conciertos/ or /en/tickets/ and need redirect
  const isOnPluralRoute = location.pathname.startsWith('/conciertos/') || location.pathname.startsWith('/en/tickets/');
  
  // State to track if we've already initiated a redirect
  const [isRedirecting, setIsRedirecting] = useState(false);
  
  // Redirect to normalized URL if slug has double dashes
  useEffect(() => {
    if (rawSlug !== artistSlug && artistSlug) {
      navigate(localePath(`/conciertos/${artistSlug}`), { replace: true });
    }
  }, [rawSlug, artistSlug, navigate, localePath]);

  // Fetch SEO content from materialized view
  const { seoContent } = useAggregationSEO(artistSlug, 'artist', locale);

  const filters = useListFilters({ defaultCountry: "all", defaultSort: "date-asc" });
  const f = filters.values;
  const [displayCount, setDisplayCount] = usePageState<number>("displayCount", 30);
  
  const { ref: loadMoreRef, inView } = useInView({
    threshold: 0
  });

  // Fetch events for this artist from both concerts and festivals
  const { data: events, isLoading } = useQuery({
    queryKey: ["artist-events", artistSlug],
    queryFn: async () => {
      // Supabase devuelve como máximo 1.000 filas: primero se buscan los ids del
      // artista con una consulta ligera (todas las páginas) y luego solo sus eventos.
      const now = new Date().toISOString();
      const slugLower = artistSlug.toLowerCase();
      const slugWords = normalizeSearch(artistSlug.replace(/-/g, ' '));
      const isArtist = (name: string) =>
        !!name && (generateSlug(name) === slugLower || normalizeSearch(name) === slugWords);

      // Conciertos: solo los del artista (antes se bajaba el índice entero, ~6.000 filas).
      // Se busca por el slug con comodines ("simply-red" → "%simply%red%") y se afina en el cliente.
      const slugPattern = `%${slugLower.split("-").filter(Boolean).join("%")}%`;
      const [directConcerts, festivalsAll] = await Promise.all([
        fetchAll<any>((from, to) =>
          supabase
            .from("mv_concerts_cards")
            .select("*")
            .gte("event_date", now)
            .ilike("artist_name", slugPattern)
            .order("id", { ascending: true })
            .range(from, to)
        ),
        // Festivales: antes se bajaban TODOS con select=* en cada visita (~250 kB, ~195 MB/día de cuota
        // de Supabase, sobre todo bots). Ahora un índice ligero y luego solo las filas del artista.
        fetchAll<any>((from, to) =>
          supabase
            .from("mv_festivals_cards")
            .select("id, main_attraction, attraction_names")
            .gte("event_date", now)
            .order("event_date", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to)
        ).then(async (index) => {
          const ids = index
            .filter((e: any) => isArtist(e.main_attraction || "") || (e.attraction_names || []).some((n: string) => isArtist(n)))
            .map((e: any) => e.id);
          if (!ids.length) return [];
          const { data, error } = await supabase.from("mv_festivals_cards").select("*").in("id", ids);
          if (error) throw error;
          return data || [];
        }),
      ]);

      let concerts = directConcerts.filter((e: any) => isArtist(e.artist_name || ''));
      if (concerts.length === 0) {
        // Nombres con tildes o signos que el slug no recoge ("André Rieu"): el nombre real sale de
        // mv_attractions por su slug. Antes se bajaba el índice entero de conciertos (~5.700 filas en
        // 6 páginas, ~90 MB/día de cuota), también para cada URL inexistente que pedían los bots.
        const { data: attraction } = await supabase
          .from("mv_attractions")
          .select("attraction_name")
          .eq("attraction_slug", slugLower)
          .limit(1)
          .maybeSingle();
        const realName = (attraction as any)?.attraction_name as string | undefined;
        if (realName) {
          concerts = await fetchAll<any>((from, to) =>
            supabase
              .from("mv_concerts_cards")
              .select("*")
              .gte("event_date", now)
              .ilike("artist_name", realName.replace(/[%_]/g, (c) => `\\${c}`))
              .order("id", { ascending: true })
              .range(from, to)
          );
          concerts = concerts.filter((e: any) => isArtist(e.artist_name || "") || normalizeSearch(e.artist_name || "") === normalizeSearch(realName));
        }
      }
      // Fuera suplementos que no son el concierto (Premium Packages, palcos, upgrades...)
      concerts = concerts.filter((e: any) => !isNonConcert(e.name));
      const concertsRes = { data: concerts };
      const festivalsRes = { data: festivalsAll };

      const allEvents = [...(concertsRes.data || []), ...(festivalsRes.data || [])] as any[];
      
      // Filter by artist slug - check artist_name and attraction_names
      const normalizedSlug = normalizeSearch(artistSlug.replace(/-/g, ' '));
      
      const filtered = allEvents.filter((event: any) => {
        // Check primary artist_name (concerts)
        const artistName = event.artist_name || '';
        if (generateSlug(artistName) === artistSlug.toLowerCase() ||
            normalizeSearch(artistName) === normalizedSlug) {
          return true;
        }
        
        // Check main_attraction (festivals)
        const mainAttraction = event.main_attraction || '';
        if (generateSlug(mainAttraction) === artistSlug.toLowerCase() ||
            normalizeSearch(mainAttraction) === normalizedSlug) {
          return true;
        }
        
        // Check attraction_names array (for festivals with multiple artists)
        const attractionNames = event.attraction_names || [];
        return attractionNames.some((name: string) => {
          return generateSlug(name) === artistSlug.toLowerCase() ||
                 normalizeSearch(name) === normalizedSlug;
        });
      });
      
      // Sort by date after filtering
      filtered.sort((a: any, b: any) => new Date(a.event_date || 0).getTime() - new Date(b.event_date || 0).getTime());
      
      return filtered;
    },
    enabled: !!artistSlug,
  });

  // Get artist name from first event - check both artist_name (concerts) and main_attraction (festivals)
  // IMPORTANT: Must be defined BEFORE any conditional returns to maintain hook order
  const artistName = events && events.length > 0 
    ? (events[0] as any).artist_name || (events[0] as any).main_attraction || artistSlug.replace(/-/g, ' ')
    : artistSlug.replace(/-/g, ' ');

  // Fetch rich editorial content (available for ~14 artists)
  const { data: artistContent } = useArtistContent(artistName);
  const { data: tourContent } = useTourContent(artistSlug);

  // Fetch pre-built Schema.org JSON-LD from materialized view
  const { data: artistSchema } = useArtistSchema(artistName);
  const isEnglish = locale === 'en';

  // Get hero image from first event
  const heroImage = (events?.[0] as any)?.image_large_url || (events?.[0] as any)?.image_standard_url;

  // Get genre from first event
  const artistGenre = (events?.[0] as any)?.genre || null;
  const genreSlug = (events?.[0] as any)?.genre_slug || null;

  // Extract unique cities for filters with event counts
  // IMPORTANT: All useMemo hooks must be called BEFORE any conditional returns
  const cities = useMemo(() => {
    if (!events) return [];
    const uniqueCities = [...new Set(events.map(e => e.venue_city).filter(Boolean))];
    return uniqueCities.sort() as string[];
  }, [events]);

  // Cities with event counts and images for destination section
  const citiesWithData = useMemo(() => {
    if (!events) return [];
    const cityMap = new Map<string, { count: number; image: string | null; slug: string }>();
    
    events.forEach((event: any) => {
      const city = event.venue_city;
      if (city) {
        const existing = cityMap.get(city);
        if (existing) {
          existing.count++;
        } else {
          cityMap.set(city, {
            count: 1,
            image: event.image_standard_url || event.image_large_url,
            slug: event.venue_city_slug || normalizeSearch(city).replace(/\s+/g, '-')
          });
        }
      }
    });
    
    return Array.from(cityMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [events]);

  // Fetch related artists from the same genre
  // IMPORTANT: All useQuery hooks must be called BEFORE any conditional returns
  const { data: relatedArtists } = useQuery({
    queryKey: ["related-artists", artistName, artistGenre],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      // Antes salían los 4 primeros del género por fecha (artistas pequeños de cualquier país).
      // Ahora: artistas que tocan en los mismos recintos (mismo tamaño y público); si faltan, del género.
      const me = normalizeSearch(artistName);
      const venues = [...new Set((events || []).map((e: any) => e.venue_name).filter(Boolean))].slice(0, 30) as string[];
      const pick = (rows: any[], key: (e: any) => string) => {
        const m = new Map<string, { name: string; image: string | null; slug: string; places: Set<string>; count: number }>();
        rows.forEach((e: any) => {
          const name = e.artist_name;
          // "Ziggo Dome Premium", "Parking O2": recintos o servicios que vienen como artista
          if (!name || normalizeSearch(name) === me || isNonConcert(e.name) || /premium|parking|suite|lounge/i.test(name)) return;
          const cur = m.get(name) || { name, image: null, slug: generateSlug(name), places: new Set<string>(), count: 0 };
          cur.count++;
          cur.places.add(key(e));
          if (!cur.image && e.image_standard_url) cur.image = e.image_standard_url;
          m.set(name, cur);
        });
        return Array.from(m.values())
          .filter((x) => x.image)
          .sort((x, y) => y.places.size - x.places.size || y.count - x.count)
          .map(({ name, image, slug }) => ({ name, image, slug }));
      };

      const now = new Date().toISOString();
      let result: { name: string; image: string | null; slug: string }[] = [];
      if (venues.length) {
        const { data, error } = await supabase
          .from("mv_concerts_cards")
          .select("artist_name, image_standard_url, venue_name, name")
          .in("venue_name", venues)
          .gte("event_date", now)
          .limit(1000);
        if (error) throw error;
        result = pick(data || [], (e) => e.venue_name);
      }
      if (result.length < 4 && artistGenre) {
        const { data } = await supabase
          .from("mv_concerts_cards")
          .select("artist_name, image_standard_url, venue_name, name")
          .eq("genre", artistGenre)
          .gte("event_date", now)
          .limit(500);
        const seen = new Set(result.map((r) => r.name));
        result = [...result, ...pick(data || [], (e) => e.venue_name).filter((r) => !seen.has(r.name))];
      }
      return result.slice(0, 4);
    },
    enabled: !!artistName && !isRedirecting && !!events && events.length > 0,
  });

  // Native date formatting (replaces date-fns)
  const SPANISH_MONTHS = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  const ENGLISH_MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  
  const formatMonthYear = (dateStr: string): string => {
    const date = new Date(dateStr);
    const months = locale === 'en' ? ENGLISH_MONTHS : SPANISH_MONTHS;
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const availableMonths = useMemo(() => {
    if (!events) return [];
    const monthSet = new Set<string>();
    
    events.forEach(event => {
      if (event.event_date) {
        const monthYear = formatMonthYear(event.event_date);
        monthSet.add(monthYear);
      }
    });
    
    return Array.from(monthSet).sort((a, b) => {
      // Parse "enero 2026" / "January 2026" format back to comparable dates
      const parseMonth = (str: string) => {
        const [month, year] = str.split(' ');
        const monthIdx = SPANISH_MONTHS.indexOf(month) !== -1 
          ? SPANISH_MONTHS.indexOf(month)
          : ENGLISH_MONTHS.indexOf(month);
        return new Date(parseInt(year), monthIdx >= 0 ? monthIdx : 0);
      };
      return parseMonth(a).getTime() - parseMonth(b).getTime();
    });
  }, [events]);

  // País, ciudades y meses para los filtros (las ciudades dependen del país elegido)
  const countries = useMemo(() => countCountries((events || []).map(countryOfEvent)), [events]);
  const inCountry = useMemo(() => (events || []).filter((e: any) => f.country === "all" || countryOfEvent(e) === f.country), [events, f.country]);
  const countryCities = useMemo(() => uniqueSorted(inCountry.map((e: any) => e.venue_city)), [inCountry]);
  const monthOpts = useMemo(() => monthOptions(inCountry.map((e: any) => e.event_date), locale), [inCountry, locale]);

  // Filtrar y ordenar (lógica común a todos los listados)
  const filteredAndSortedEvents = useMemo(() => {
    if (!events) return [];
    const accessors: ListAccessors<any> = {
      text: (e) => [e.name, e.venue_city],
      country: countryOfEvent,
      city: (e) => e.venue_city,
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
  const packMap = usePackMap(displayedEvents.map((e: any) => e.id));

  // SEO Gold Format: [Artista]: Conciertos, Gira y Entradas 2026 | FEELOMOVE+
  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;
  const seoYear = events?.some((e: any) => new Date(e.event_date).getFullYear() > currentYear) ? nextYear : currentYear;
  
  // SEO: prefer artist content SEO fields when available
  // Strip trailing " | FEELOMOVE+" from DB titles to avoid duplication (SEOHead appends it)
  const stripBrand = (t: string) => t.replace(/\s*\|\s*FEELOMOVE\+\s*$/i, '');
  // Mismo formato que el prerender (src/utils/prerender.ts)
  const fallbackTitle = locale === 'en'
    ? `${artistName} Tour ${seoYear}: Dates & Tickets`
    : `${artistName}: gira ${seoYear}, fechas y entradas`;
  const rawTitle = artistContent
    ? (locale === 'en' ? artistContent.seo_title_en : artistContent.seo_title_es) || fallbackTitle
    : fallbackTitle;
  const seoTitle = stripBrand(rawTitle);
  // Meta: la de la ficha de artista; si no hay, la de la gira europea (Contenido); si no, la genérica
  const lang2 = locale === 'en' ? 'en' : 'es';
  const seoDescription =
    (artistContent ? (locale === 'en' ? artistContent.meta_description_en : artistContent.meta_description_es) : '') ||
    tourText(tourContent, 'meta_description', lang2) ||
    (locale === 'en'
      ? `Check all confirmed tour dates for ${artistName}. Updated concert info and ticket sales. ${events?.length || 0} dates available.`
      : `Consulta todas las fechas confirmadas de la gira de ${artistName}. Información actualizada de conciertos y venta de entradas. ${events?.length || 0} fechas disponibles.`);
  // Un solo FAQPage: el de la vista de schema (o el de la ficha) + el de la gira
  const schemaFaq = isEnglish ? artistSchema?.faq_schema_en : artistSchema?.faq_schema_es;
  const baseFaq = schemaFaq
    ? faqFromSchema(schemaFaq)
    : ((isEnglish ? artistContent?.faq_en : artistContent?.faq_es) || []).map((f) => ({ q: f.q, a: f.a }));
  const faqPage = mergedFaqPage(baseFaq, tourFaq(tourContent, lang2));

  // JSON-LD for MusicGroup + FAQPage is now injected exclusively via useArtistSchema
  // (from mv_artists_schema_org). No inline jsonLd passed to SEOHead.

  // CRITICAL SEO: If artist has exactly 1 event, redirect directly to event page
  // Uses useLayoutEffect + window.location.replace for IMMEDIATE redirect before paint
  // This ensures Googlebot sees the redirect in the first cycle, not a rendered page
  // IMPORTANT: This hook must be AFTER all other hooks to maintain consistent hook order
  useLayoutEffect(() => {
    if (isLoading || events === undefined || isRedirecting) return;
    
    // No events → stay on URL, show not-found inline (no redirect)
    if (events.length === 0) {
      return;
    }
    
    // Con un solo evento también se muestra la página del artista (Alex, 2026-12-08):
    // antes se redirigía a la ficha del evento y el enlace al artista parecía roto.
  }, [events, isLoading, artistSlug, isRedirecting]);

  // Load more when scrolling to bottom
  useEffect(() => {
    if (inView && displayedEvents.length < filteredAndSortedEvents.length) {
      setDisplayCount(prev => Math.min(prev + 30, filteredAndSortedEvents.length));
    }
  }, [inView, displayedEvents.length, filteredAndSortedEvents.length]);
  
  // Block rendering completely if redirect is in progress
  // IMPORTANT: This conditional return is AFTER all hooks
  if (isRedirecting) {
    return null;
  }

  // Not-found: no events for this artist slug — stay on URL with noindex
  if (!isLoading && events && events.length === 0) {
    const listingPath = locale === 'en' ? '/en/tickets' : '/conciertos';
    const listingLabel = locale === 'en' ? 'View all concerts' : 'Ver todos los conciertos';
    const notFoundMsg = locale === 'en'
      ? "This artist doesn't have any concerts available at this time."
      : 'Este artista no tiene conciertos disponibles actualmente.';

    return (
      <ArtistFallbackRedirect slug={rawSlug || ""} locale={locale}>
        <SEOHead
          title={locale === 'en' ? 'Artist not found' : 'Artista no encontrado'}
          description={notFoundMsg}
          noindexFollow={true}
          ogType="website"
        />
        <div className="min-h-screen bg-background">
          <Navbar />
          <main className="container mx-auto px-4 py-24 mt-16 text-center">
            <h1 className="text-2xl font-semibold text-foreground mb-4">{notFoundMsg}</h1>
            <Link
              to={listingPath}
              className="inline-flex items-center gap-2 text-primary hover:underline font-medium"
            >
              {listingLabel}
            </Link>
          </main>
          <Footer />
        </div>
      </ArtistFallbackRedirect>
    );
  }


  return (
    <>
      <SEOHead
        title={seoTitle}
        description={seoDescription}
        canonical={locale === 'en' ? `https://feelomove.com/en/tickets/${artistSlug}` : `https://feelomove.com/conciertos/${artistSlug}`}
        ogImage={heroImage || undefined}
        pageType="ItemPage"
        preloadImage={heroImage}
      />
      {/* Un único FAQPage: preguntas de la ficha/vista de schema + las de la gira europea */}
      {faqPage && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(faqPage)}</script>
        </Helmet>
      )}
      {artistSchema && (
        <Helmet>
          {artistSchema.music_group_schema && (
            <script type="application/ld+json">
              {JSON.stringify(artistSchema.music_group_schema)}
            </script>
          )}
        </Helmet>
      )}
      <div className="min-h-screen bg-background">
        <Navbar />
        
        <div className="container mx-auto px-4 pt-8 mt-16">
          {/* Breadcrumbs */}
          <div className="mb-4">
            <Breadcrumbs />
          </div>
        </div>
        
        {/* Hero Header - Full Width with Artist Image */}
        <div className="relative w-full h-[300px] sm:h-[400px] overflow-hidden">
          {heroImage ? (
            <img
              src={heroImage}
              alt={`${artistName} - ${locale === 'en' ? 'Concerts and tour in Spain and Europe' : 'Conciertos y gira en España y Europa'}`}
              className="w-full h-full object-cover"
              loading="eager"
              decoding="sync"
              // @ts-expect-error - fetchpriority is valid HTML but React types don't recognize lowercase
              fetchpriority="high"
              width={1200}
              height={400}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-accent/20 to-background" />
          )}
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/30" />
          <div className="absolute top-3 right-3 z-10">
            <ShareButton
              title={artistName}
              text={`${locale === 'en' ? `${artistName} concerts` : `Conciertos de ${artistName}`} · ${t("Entradas y hoteles en feelomove+")}`}
              contentType="artist"
            />
          </div>
          
          {/* Artist Name */}
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
            <div className="container mx-auto">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-foreground tracking-tight">
                {locale === 'en' ? artistName : (seoContent?.h1Content || artistName)}
              </h1>
              {locale === 'en' || !seoContent?.introText ? (
                events && events.length > 0 && (
                  <p className="text-muted-foreground mt-3 text-lg max-w-2xl line-clamp-2">
                    {locale === 'en'
                      ? `Discover all concerts by ${artistName} in Spain and Europe. We have ${events.length} confirmed events in ${cities.length} different cities.${events[0]?.event_date ? ` The next concert will be on ${new Date(events[0].event_date).toLocaleDateString('en-GB')}.` : ''} Don't miss the chance to see ${artistName} live!`
                      : `Descubre todos los conciertos de ${artistName} en España y Europa. Tenemos ${events.length} eventos confirmados en ${cities.length} ciudades diferentes.${events[0]?.event_date ? ` El próximo concierto será el ${new Date(events[0].event_date).toLocaleDateString('es-ES')}.` : ''} ¡No te pierdas la oportunidad de ver a ${artistName} en directo!`
                    }
                  </p>
                )
              ) : (
                <p className="text-muted-foreground mt-3 text-lg max-w-2xl line-clamp-2">
                  {seoContent.introText}
                </p>
              )}
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                <span className="bg-accent text-accent-foreground px-3 py-1 rounded-full text-sm font-bold">
                  {events?.length || 0} {t('eventos')}
                </span>
                {artistGenre && (
                  <Link
                    to={`/generos/${genreSlug}`}
                    className="bg-foreground text-background px-3 py-1 rounded-full text-sm font-bold hover:bg-foreground/80 transition-colors"
                  >
                    {artistGenre}
                  </Link>
                )}
                {cities.length > 0 && (
                  <span className="text-muted-foreground text-sm">
                    {locale === 'en' ? 'in' : 'en'} {cities.slice(0, 3).map((c) => cityLabel(c, locale)).join(", ")}{cities.length > 3 ? ` +${cities.length - 3}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <div className="container mx-auto px-4 py-6">

        {/* "¿Dónde te sale mejor?": solo artistas con fechas en España y 2+ países (v_artist_tour_compare) */}
        <TourCompare artistSlug={artistSlug} artistName={artistName} lang={isEnglish ? "en" : "es"} placement="artist" content={tourContent} className="mb-6" />

        <ListFilters
          state={filters}
          countries={countries}
          eventCities={inCountry.map((e: any) => e.venue_city)}
          cities={countryCities}
                    months={monthOpts}
          sortOptions={["date-asc", "date-desc", "price-asc", "price-desc"]}
          searchPlaceholder={t('Buscar eventos o artistas...')}
        />

          {/* Events Grid */}
          {isLoading ? (
            <>
              {/* Mobile: List Skeletons */}
              <div className="md:hidden space-y-0 -mx-4">
                {[...Array(6)].map((_, i) => (
                  <EventListCardSkeleton key={i} />
                ))}
              </div>
              {/* Desktop: Grid Skeletons */}
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">
                {[...Array(6)].map((_, i) => (
                  <EventCardSkeleton key={i} />
                ))}
              </div>
            </>
          ) : filteredAndSortedEvents.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-xl text-muted-foreground mb-4">{t('No se encontraron eventos')}</p>
              <p className="text-muted-foreground">{t('Prueba ajustando los filtros o la búsqueda')}</p>
            </div>
          ) : (
            <>
              {/* Mobile: Compact List View */}
              <div className="md:hidden space-y-0 -mx-4">
                {displayedEvents.map((event, index) => (
                  <EventListCard 
                    key={event.id} 
                    event={event} 
                    priority={index < 5} 
                    pack={packMap?.get(String(event.id))}
                    list="artista"
                    position={index + 1}
                  />
                ))}
              </div>
              
              {/* Desktop: Grid View */}
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">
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

          {/* Destinations Section - Compact List with Images */}
          {citiesWithData.length > 0 && (
            <div className="mt-16 mb-12">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-foreground">{locale === 'en' ? `Destinations for ${artistName}` : `Destinos de ${artistName}`}</h2>
                <Link
                  to={localePath('/destinos')}
                  className="flex items-center gap-1 text-foreground hover:text-foreground/70 font-semibold transition-colors"
                >
                    {t('Ver todos')} 
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </Link>
              </div>
              <div className="bg-card border border-border rounded-xl divide-y divide-border">
                {citiesWithData.slice(0, 6).map((city, index) => (
                  <Link
                    key={city.name}
                    to={localePath(`/destinos/${city.slug}`)}
                    className="flex items-center justify-between p-4 hover:bg-accent/5 transition-colors group animate-fade-in"
                    style={{ animationDelay: `${index * 0.05}s` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-muted flex-shrink-0 ring-2 ring-transparent group-hover:ring-accent transition-all">
                        {city.image ? (
                          <img
                            src={city.image}
                            alt={cityLabel(city.name, locale)}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-accent/20 to-muted" />
                        )}
                      </div>
                      <span className="font-semibold text-foreground group-hover:text-accent transition-colors">
                        {cityLabel(city.name, locale)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-background bg-foreground px-3 py-1 rounded-full font-medium">
                        {city.count} {city.count === 1 ? t('evento') : t('eventos')}
                      </span>
                      <svg className="h-5 w-5 text-muted-foreground group-hover:text-accent transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Related Artists Section */}
          {relatedArtists && relatedArtists.length > 0 && (
            <div className="mt-12 mb-12">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-foreground">{t('Artistas relacionados')}</h2>
                {genreSlug && (
                  <Link 
                    to={`/generos/${genreSlug}`}
                    className="flex items-center gap-1 text-foreground hover:text-foreground/70 font-semibold transition-colors"
                  >
                    {t('Ver todos')} 
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {relatedArtists.map((artist: any, index: number) => (
                  <Link
                    key={artist.slug}
                    to={localePath(`/conciertos/${artist.slug}`)}
                    className="group relative aspect-square rounded-xl overflow-hidden animate-fade-in"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    {artist.image ? (
                      <img
                        src={artist.image}
                        alt={artist.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-accent/20 to-muted" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4">
                      <h3 className="font-bold text-white text-lg line-clamp-2">{artist.name}</h3>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
          
          {/* Rich Editorial Content (when available) */}
          {artistContent && (
            <ArtistRichContent
              artistContent={artistContent}
              language={locale === 'en' ? 'en' : 'es'}
            />
          )}

          {/* Related Links for SEO */}
          <RelatedLinks slug={artistSlug} type="artist" />
        </div>
        <Footer />
      </div>
    </>
  );
};

export default ArtistaDetalle;
