import { useMemo, useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import { cityLabel } from "@/lib/cityNames";
import { useParams, Navigate, useLocation } from "react-router-dom";
import { foldSpecialChars } from "@/lib/slugFold";
import { CITY_SLUG_REDIRECTS } from "@/lib/citySlugRedirects";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHero from "@/components/PageHero";
import { SEOHead } from "@/components/SEOHead";
import { SEOText } from "@/components/SEOText";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import EventListCard, { EventListCardSkeleton } from "@/components/EventListCard";
import JustAnnounced from "@/components/JustAnnounced";

import { supabase } from "@/integrations/supabase/client";
import { useServerEvents, useEventFacets } from "@/hooks/useServerEvents";
import LoadMore from "@/components/LoadMore";
import { useAggregationSEO } from "@/hooks/useAggregationSEO";
import { RelatedLinks } from "@/components/RelatedLinks";
import { buildDestinationSeoDescription } from "@/lib/seoDescriptions";
import ListFilters from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { monthOptions } from "@/lib/listFilters";
import { useTranslation } from "@/hooks/useTranslation";
import { DestinationFAQSchema } from "@/components/DestinationFAQSchema";
import ShareButton from "@/components/ShareButton";
import { Link } from "react-router-dom";
import { parseMonthSlug, monthSlug, monthLabel, cityMonthPath, monthKeyOf, CITY_MONTH_MIN_EVENTS } from "@/lib/cityMonth";
import { usePackMap } from "@/lib/listPack";

// Normalize slug by removing accents for DB matching
const normalizeSlug = (slug: string): string => {
  return foldSpecialChars(slug)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
};

/**
 * CRITICAL: Generate SEO content from slug IMMEDIATELY
 * This runs BEFORE any fetch to prevent Soft 404
 */
const generateCityNameFromSlug = (slug: string): string => {
  // Handle common city slug patterns
  const cityMap: Record<string, string> = {
    'a-coruna': 'A Coruña',
    'san-sebastian': 'San Sebastián',
    'palma': 'Palma de Mallorca',
    'malaga': 'Málaga',
    'cordoba': 'Córdoba',
    'cadiz': 'Cádiz',
    'caceres': 'Cáceres',
    'almeria': 'Almería',
    'jaen': 'Jaén',
    'leon': 'León',
    'gijon': 'Gijón',
  };
  
  if (cityMap[slug]) return cityMap[slug];
  
  // Default: capitalize each word
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

/** Slugs antiguos de ciudad (letras perdidas, p. ej. "od" → "lodz"): redirige a la URL nueva */
const DestinoDetalleRedirect = () => {
  const { destino } = useParams<{ destino: string }>();
  const { search } = useLocation();
  const { locale } = useTranslation();
  const slug = destino ? decodeURIComponent(destino).toLowerCase() : "";
  const target = CITY_SLUG_REDIRECTS[slug];
  if (target) {
    const base = locale === "en" ? "/en/destinations" : "/destinos";
    return <Navigate to={`${base}/${target}${search}`} replace />;
  }
  return <DestinoDetalle />;
};

/** /destinos/:destino/:mes (p. ej. /destinos/madrid/enero-2027): la ciudad filtrada por un mes */
export const DestinoMes = () => {
  const { destino, mes } = useParams<{ destino: string; mes: string }>();
  const { locale } = useTranslation();
  const key = parseMonthSlug(mes);
  const base = locale === "en" ? "/en/destinations" : "/destinos";
  // Segmento que no es un mes (URLs mal formadas como /destinos/pamplona/iruña): a la ciudad
  if (!key) return <Navigate to={`${base}/${destino}`} replace />;
  // Mes en el idioma equivocado (/en/destinations/madrid/marzo-2027): a su URL buena
  const lang = locale === "en" ? "en" : "es";
  if (mes !== monthSlug(key, lang) && destino) return <Navigate to={cityMonthPath(destino, key, lang)} replace />;
  return <DestinoDetalle key={`${destino}|${key}`} monthKey={key} />;
};

const DestinoDetalle = ({ monthKey }: { monthKey?: string } = {}) => {
  const { t, locale } = useTranslation();
  const { destino } = useParams<{ destino: string }>();
  const rawSlug = destino ? decodeURIComponent(destino) : "";
  const citySlug = normalizeSlug(rawSlug);
  
  // CRITICAL: Generate city name IMMEDIATELY from slug (no fetch)
  // This ensures Google sees valid H1 and meta tags instantly
  const cityNameFromSlug = generateCityNameFromSlug(citySlug);
  
  // Fetch SEO content from materialized view
  const { seoContent } = useAggregationSEO(citySlug, 'city', locale);
  
  const filters = useListFilters({ defaultCountry: "all", defaultSort: "date-asc", fixed: monthKey ? { month: monthKey } : {} });
  const f = filters.values;

  // Fetch city image from lite_tbl_city_mapping
  const { data: cityInfo } = useQuery({
    queryKey: ["city-info", citySlug],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      // Antes se bajaba la tabla entera en cada visita: ahora solo la fila de esta ciudad.
      // El nombre exacto (con tildes) sale de mv_destinations_cards por su slug.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: dest } = await (supabase as any)
        .from("mv_destinations_cards")
        .select("city_name, country_code")
        .eq("city_slug", citySlug)
        .maybeSingle();
      if (dest?.city_name) {
        const { data: row } = await supabase
          .from("lite_tbl_city_mapping")
          .select("imagen_ciudad, country_code")
          .eq("ticketmaster_city", dest.city_name)
          .limit(1)
          .maybeSingle();
        return { image: row?.imagen_ciudad || null, country: row?.country_code || dest.country_code || "ES" };
      }

      // Ciudad sin eventos en la vista: búsqueda antigua por slug en la tabla de ciudades
      const { data } = await supabase
        .from("lite_tbl_city_mapping")
        .select("ticketmaster_city, imagen_ciudad, country_code");
      if (!data) return null;
      const match = (data as any[]).find(c =>
        normalizeSlug(c.ticketmaster_city || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === citySlug.toLowerCase()
      );
      return match ? { image: match.imagen_ciudad || null, country: match.country_code || "ES" } : null;
    },
    enabled: !!citySlug,
  });

  // Eventos de la ciudad paginados en el servidor (24 cada vez, filtros y orden en la BD)
  const base = useMemo(() => ({ citySlug }), [citySlug]);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useServerEvents(base, f, !!citySlug);
  const { data: facets } = useEventFacets(base, f.country);

  // Texto propio de la ciudad (intro, dónde dormir y FAQ), si Contenido lo ha escrito
  const { data: cityContent } = useQuery({
    queryKey: ["city-content", citySlug],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any)
        .from("tm_tbl_city_content")
        .select("intro_text_es,intro_text_en,where_to_stay_es,where_to_stay_en,faq_es,faq_en")
        .eq("city_slug", citySlug)
        .maybeSingle();
      return data as Record<string, unknown> | null;
    },
    enabled: !!citySlug && !monthKey,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: any[] = useMemo(() => (data?.pages || []).flatMap((p) => p.rows), [data]);
  const loadMore = useCallback(() => { fetchNextPage(); }, [fetchNextPage]);
  // Total de la ciudad (sin filtros) para el SEO y el noindex
  const cityTotal = facets?.total ?? 0;

  // Número de festivales de la ciudad (solo el conteo, sin descargar filas)
  const { data: festivalsCount = 0 } = useQuery({
    queryKey: ["city-festivals-count", citySlug],
    staleTime: 15 * 60 * 1000,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { count } = await (supabase as any)
        .from("mv_list_events")
        .select("id", { count: "exact", head: true })
        .eq("venue_city_slug", citySlug)
        .eq("is_festival", true)
        .eq("is_service", false)
        .gte("event_date", new Date().toISOString());
      return count || 0;
    },
    enabled: !!citySlug,
  });

  // CRITICAL: Use immediate city name from slug, fallback to fetched data
  // Nombre para enseñar (en español: Berlín, Praga...). Las consultas usan el slug, no este nombre.
  const cityName = cityLabel(events[0]?.venue_city || cityNameFromSlug, locale);
  
  // Get hero image - prefer city image, fallback to first event
  const heroImage = cityInfo?.image || events[0]?.image_large_url || events[0]?.image_standard_url;

  // Opciones de filtro de una consulta ligera
  const genres = facets?.genres ?? [];
  const artists = facets?.artists ?? [];
  const monthOpts = useMemo(() => monthOptions(facets?.months ?? [], locale), [facets, locale]);

  // SEO content (Súper SEO: conteos + artistas + precio)
  const topArtistsList = artists.slice(0, 6);
  const concertsCount = Math.max(cityTotal - festivalsCount, 0);
  const minPriceEur = (() => {
    const prices = (events || [])
      .map((e: any) => e.price_min_incl_fees)
      .filter((p: any) => typeof p === "number" && p > 0) as number[];
    return prices.length ? Math.min(...prices) : null;
  })();

  const seoDescription = buildDestinationSeoDescription({
    cityName,
    totalEvents: cityTotal,
    concertsCount,
    festivalsCount,
    topArtists: topArtistsList,
    minPriceEur,
  });

  // Generate JSON-LD structured data for destination (ItemList with complete Event objects for Google)
  const jsonLdData = useMemo(() => {
    const itemList = (events || []).slice(0, 15).map((event: any, index: number) => {
      const isConcert = "artist_name" in event;
      // CRITICAL SEO: Use plural routes as canonical
      const eventUrl = isConcert
        ? `https://feelomove.com/conciertos/${event.slug}`
        : `https://feelomove.com/festivales/${event.slug}`;
      const artistName = event.artist_name || event.main_attraction || event.name;

      return {
        "@type": "ListItem",
        "position": index + 1,
        "item": {
          "@type": isConcert ? "MusicEvent" : "Festival",
          "name": event.name,
          "description": locale === 'en' ? `${isConcert ? 'Concert' : 'Festival'} in ${cityName}. Buy tickets and book a hotel.` : `${isConcert ? 'Concierto' : 'Festival'} en ${cityName}. Compra entradas y reserva hotel.`,
          "startDate": event.event_date,
          "endDate": event.event_date,
          "eventStatus": event.sold_out ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
          "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
          "url": eventUrl,
          "image": [event.image_large_url || event.image_standard_url || "https://feelomove.com/og-image.jpg"],
          "location": {
            "@type": "Place",
            "name": event.venue_name || "Recinto del evento",
            "address": {
              "@type": "PostalAddress",
              "streetAddress": event.venue_name || "Recinto del evento",
              "addressLocality": cityName,
              "addressCountry": cityInfo?.country || "ES"
            }
          },
          "organizer": {
            "@type": "Organization",
            "name": "FEELOMOVE+",
            "url": "https://feelomove.com"
          },
          "offers": {
            "@type": "Offer",
            "url": eventUrl,
            "price": event.price_min_incl_fees || 0,
            "priceCurrency": event.currency || "EUR",
            "availability": event.sold_out ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            "validFrom": new Date().toISOString()
          },
          "performer": artistName ? {
            "@type": "MusicGroup",
            "name": artistName
          } : undefined
        }
      };
    });

    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": locale === 'en' ? `Concerts and Festivals in ${cityName}` : `Conciertos y Festivales en ${cityName}`,
      "description": seoDescription,
      "url": `https://feelomove.com/destinos/${citySlug}`,
      "numberOfItems": cityTotal,
      "itemListElement": itemList
    };
  }, [cityName, citySlug, seoDescription, events, cityInfo, cityTotal]);

  // BreadcrumbList JSON-LD
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": locale === 'en' ? "Home" : "Inicio",
        "item": "https://feelomove.com"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": locale === 'en' ? "Destinations" : "Destinos",
        "item": "https://feelomove.com/destinos"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": cityName,
        "item": `https://feelomove.com/destinos/${citySlug}`
      }
    ]
  };

  // CRITICAL: Determine noindex ONLY after data loads AND confirms no events
  // During loading, we index (to prevent Soft 404)
  const shouldNoIndex = monthKey
    ? !isLoading && !hasNextPage && events.length < CITY_MONTH_MIN_EVENTS
    : !!facets && cityTotal === 0;

  // Página de un mes concreto (/destinos/madrid/enero-2027)
  const lang = locale === "en" ? "en" : "es";
  const monthText = monthKey ? monthLabel(monthKey, lang) : "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const monthArtists = [...new Set(events.map((e: any) => e.artist_name || e.main_attraction).filter(Boolean))].slice(0, 4) as string[];
  const cityIntro = (cityContent?.[`intro_text_${lang}`] as string) || "";
  const cityStay = (cityContent?.[`where_to_stay_${lang}`] as string) || "";
  const cityFaq = (Array.isArray(cityContent?.[`faq_${lang}`]) ? (cityContent![`faq_${lang}`] as Array<{ q?: string; a?: string }>) : [])
    .filter((x): x is { q: string; a: string } => !!x?.q && !!x?.a);
  const faqJsonLd = cityFaq.length >= 2
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: cityFaq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
      }
    : null;
  // Años con eventos ("2026-2027"), como en el prerender
  const yearsLabel = (() => {
    const ys = [...new Set(monthOpts.map((m) => m.value.slice(0, 4)))].sort();
    return ys.length > 1 ? `${ys[0]}-${ys[ys.length - 1]}` : (ys[0] || "");
  })();
  const pageTitle = monthKey
    ? (lang === "en" ? `Concerts in ${cityName} in ${monthText} - Tickets & Hotels` : `Conciertos en ${cityName} en ${monthText} - Entradas y Hoteles`)
    : (lang === "en"
        ? `Concerts in ${cityName}${yearsLabel ? ` ${yearsLabel}` : ""} - Tickets & Hotels`
        : `Conciertos en ${cityName}${yearsLabel ? ` ${yearsLabel}` : ""} - Entradas y Hoteles`);
  const pageDescription = monthKey
    ? (lang === "en"
        ? `Concerts and festivals in ${cityName} in ${monthText}${monthArtists.length ? `: ${monthArtists.join(", ")} and more` : ""}.${minPriceEur ? ` Tickets from €${minPriceEur}.` : ""} Book tickets + a hotel near the venue.`
        : `Conciertos y festivales en ${cityName} en ${monthText}${monthArtists.length ? `: ${monthArtists.join(", ")} y más` : ""}.${minPriceEur ? ` Entradas desde ${minPriceEur} €.` : ""} Reserva entradas + hotel cerca del recinto.`)
    : seoDescription;
  const pagePath = monthKey
    ? cityMonthPath(citySlug, monthKey, lang)
    : (lang === "en" ? `/en/destinations/${citySlug}` : `/destinos/${citySlug}`);
  const cityPath = lang === "en" ? `/en/destinations/${citySlug}` : `/destinos/${citySlug}`;
  // Enlaces a las páginas por mes (solo en la página de la ciudad)
  const monthLinks = monthKey ? [] : monthOpts.slice(0, 12);
  const packMap = usePackMap(events.map((e) => e.id));
  const [introOpen, setIntroOpen] = useState(false);

   return (
    <>
      {!faqJsonLd && <DestinationFAQSchema
        citySlug={citySlug}
        cityName={cityName}
        eventCount={cityTotal}
        nextEventName={events?.[0]?.name || undefined}
        nextEventDate={events?.[0]?.event_date || undefined}
        locale={locale}
      />}
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonical={`https://feelomove.com${pagePath}`}
        pageType="CollectionPage"
        jsonLd={faqJsonLd ? [jsonLdData, breadcrumbJsonLd, faqJsonLd] : [jsonLdData, breadcrumbJsonLd]}
        preloadImage={heroImage}
        ogImage={heroImage || undefined}
        forceNoIndex={shouldNoIndex}
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 mt-16">
          
          {/* Breadcrumbs */}
          <div className="mb-4">
            <Breadcrumbs />
          </div>
          
          {/* CRITICAL: H1 renders IMMEDIATELY with city name from slug */}
          {/* This prevents Google from seeing empty content (Soft 404) */}
          <PageHero
            title={monthKey
              ? (lang === "en" ? `Concerts in ${cityName} in ${monthText}` : `Conciertos en ${cityName} en ${monthText}`)
              : (locale === 'en' ? cityName : (seoContent?.h1Content || cityName))}
            imageUrl={heroImage}
            actions={<ShareButton title={cityName} text={`${locale === 'en' ? `Concerts in ${cityName}` : `Conciertos en ${cityName}`} · ${t("Entradas y hoteles en feelomove+")}`} contentType="city" />}
          />
          
          {/* H2 universal (sr-only) para evitar salto de niveles: H1 > H2 > H3 */}
          <h2 className="sr-only">{locale === 'en' ? `Featured events and experiences in ${cityName}` : `Eventos y experiencias destacadas en ${cityName}`}</h2>
          
          {/* CRITICAL SEO: Static semantic text ALWAYS visible */}
          {/* Google sees this content immediately, even during loading */}
          {/* This prevents Soft 404 by providing substantial text content */}
          {/* Mobile (redesign phase 1): the text stays in the HTML but is folded to 3 lines, so the list starts sooner */}
          <div className={cn("relative", !introOpen && "max-md:max-h-28 max-md:overflow-hidden")}>
           <div className="mb-6 p-5 bg-muted/30 rounded-xl border border-border/50">
            <h2 className="text-lg font-semibold text-foreground mb-2">
              {locale === 'en' ? `Concerts and festivals in ${cityName}` : `Conciertos y festivales en ${cityName}`}
            </h2>
            {cityIntro ? (
              <p className="text-muted-foreground leading-relaxed mb-3">{cityIntro}</p>
            ) : (
            <p className="text-muted-foreground leading-relaxed mb-3">
              {locale === 'en' 
                ? <>Buy tickets for <strong>concerts and festivals in {cityName}</strong> and book a hotel near the venue in the same place, so you can enjoy the night without worrying about getting home.</>
                : <>Compra tus entradas para <strong>conciertos y festivales en {cityName}</strong> y reserva hotel cerca del recinto en el mismo sitio, para disfrutar de la noche sin preocuparte por la vuelta.</>
              }
            </p>
            )}
            <p className="text-muted-foreground leading-relaxed">
              {isLoading ? (
                <>{t('Cargando la programación musical de')} {cityName}...</>
              ) : (
                <>
                  {concertsCount > 0 && <><strong>{concertsCount} {t('conciertos')}</strong> {t('disponibles')}. </>}
                  {festivalsCount > 0 && <><strong>{festivalsCount} {t('festivales')}</strong> {t('próximos')}. </>}
                  {minPriceEur && <>{t('Entradas desde')} <strong>{minPriceEur}€</strong>.</>}
                  {concertsCount === 0 && festivalsCount === 0 && (
                    <>{t('Actualmente no hay eventos programados en')} {cityName}. {t('Consulta otras ciudades cercanas o vuelve pronto para nuevas fechas.')}</>
                  )}
                </>
              )}
            </p>
          </div>
          
          {/* SEO Text */}
          <SEOText 
            title={locale === 'en' ? `Events in ${cityName}` : (seoContent?.h1Content || `Eventos en ${cityName}`)}
            description={locale === 'en' ? seoDescription : (seoContent?.introText || seoDescription)}
            keywords={locale === 'en' 
              ? [`concerts ${cityName}`, `festivals ${cityName}`, `events ${cityName}`, ...artists.slice(0, 3).map(a => `${a} ${cityName}`)]
              : (seoContent?.metaKeywords || [`conciertos ${cityName}`, `festivales ${cityName}`, `eventos ${cityName}`, ...artists.slice(0, 3).map(a => `${a} ${cityName}`)])}
          />
          {!introOpen && <div aria-hidden="true" className="md:hidden absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-background to-transparent" />}
          </div>
          {!introOpen && (
            <button type="button" onClick={() => setIntroOpen(true)} className="md:hidden mb-4 text-sm font-semibold underline underline-offset-2">
              {lang === "en" ? "Read more" : "Leer más"}
            </button>
          )}

        <ListFilters
          state={filters}
          genres={genres}
          artists={artists}
          months={monthKey ? undefined : monthOpts}
          sortOptions={["date-asc", "date-desc", "price-asc", "price-desc"]}
          searchPlaceholder={t('Buscar eventos o artistas...')}
        />

        {monthKey && (
          <p className="mb-4 text-sm">
            <Link to={cityPath} className="text-primary underline underline-offset-2">
              {lang === "en" ? `All concerts in ${cityName}` : `Todos los conciertos en ${cityName}`}
            </Link>
          </p>
        )}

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
        ) : events.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-xl text-muted-foreground mb-4">{t('No se encontraron eventos')}</p>
            <p className="text-muted-foreground">{t('Prueba ajustando los filtros o la búsqueda')}</p>
          </div>
        ) : (
          <>
            {/* Mobile: month chips (real links to the city+month pages) */}
            {monthLinks.length > 1 && (
              <nav aria-label={lang === "en" ? "Months" : "Meses"} className="md:hidden flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-3">
                {monthLinks.map((m) => (
                  <Link key={m.value} to={cityMonthPath(citySlug, m.value, lang)} className="shrink-0 h-10 px-4 inline-flex items-center rounded-full border border-border bg-card text-sm font-semibold capitalize">
                    {m.label}
                  </Link>
                ))}
              </nav>
            )}

            {/* Mobile: list grouped by month */}
            <div className="md:hidden space-y-0 -mx-4">
              {events.map((event, index) => {
                const mk = monthKeyOf(event.event_date);
                const prevMk = index > 0 ? monthKeyOf(events[index - 1].event_date) : null;
                const showHeader = !monthKey && mk && mk !== prevMk;
                return (
                  <div key={event.id}>
                    {showHeader && (
                      <h3 className="px-4 pt-4 pb-1 text-sm font-black uppercase tracking-wide text-muted-foreground">
                        {monthLabel(mk, lang).replace(" de ", " ")}
                      </h3>
                    )}
                    <EventListCard event={event} priority={index < 5} pack={packMap?.get(String(event.id))} list="destino" position={index + 1} />
                  </div>
                );
              })}
            </div>
            
            {/* Desktop: Grid View */}
            <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">
              {events.map((event, index) => (
                <div
                  key={event.id}
                  className="animate-fade-in"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <EventCard event={event} priority={index < 4} />
                </div>
              ))}
            </div>
            
            <LoadMore hasMore={!!hasNextPage} loading={isFetchingNextPage} onLoadMore={loadMore} />

            {monthLinks.length > 1 && (
              <nav aria-label={lang === "en" ? "Concerts by month" : "Conciertos por mes"} className="mt-8">
                <h2 className="text-lg font-semibold mb-3">
                  {lang === "en" ? `Concerts in ${cityName} by month` : `Conciertos en ${cityName} por meses`}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {monthLinks.map((m) => (
                    <Link
                      key={m.value}
                      to={cityMonthPath(citySlug, m.value, lang)}
                      className="px-3 py-1.5 rounded-full border border-border text-sm hover:bg-muted"
                    >
                      {m.label}
                    </Link>
                  ))}
                </div>
              </nav>
            )}

            {!monthKey && <JustAnnounced citySlug={citySlug} cityName={cityName} locale={locale} />}

            {/* Related Links for SEO */}
            {(cityStay || cityFaq.length > 0) && (
              <section className="mt-10 space-y-6">
                {cityStay && (
                  <div>
                    <h2 className="text-lg font-semibold mb-2">
                      {lang === "en" ? `Where to stay for a concert in ${cityName}` : `Dónde dormir para un concierto en ${cityName}`}
                    </h2>
                    <p className="text-muted-foreground leading-relaxed">{cityStay}</p>
                  </div>
                )}
                {cityFaq.length > 0 && (
                  <div>
                    <h2 className="text-lg font-semibold mb-3">{lang === "en" ? "Frequently asked questions" : "Preguntas frecuentes"}</h2>
                    <div className="space-y-4">
                      {cityFaq.map((x) => (
                        <div key={x.q}>
                          <h3 className="font-medium text-foreground">{x.q}</h3>
                          <p className="text-muted-foreground leading-relaxed">{x.a}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            <RelatedLinks slug={citySlug} type="city" />
          </>
        )}
        </div>
        <Footer />
      </div>
    </>
  );
};

export default DestinoDetalleRedirect;