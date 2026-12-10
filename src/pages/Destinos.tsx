import { useState, useMemo, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { cityLabel } from "@/lib/cityNames";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import { SEOHead } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { matchesSearch } from "@/lib/searchUtils";
import { useIsMobile } from "@/hooks/use-mobile";
import DestinationListCard, { DestinationListCardSkeleton } from "@/components/DestinationListCard";
import ListFilters, { countCountries } from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { countryName, countryToSlug, uniqueSorted } from "@/lib/listFilters";
import { CACHE_TTL } from "@/lib/cacheClient";
import { usePrefetch } from "@/hooks/usePrefetch";
import { useTranslation } from "@/hooks/useTranslation";
import { usePageState } from "@/hooks/usePageState";

// === INLINE SVG ICONS (replaces lucide-react for TBT optimization) ===
const IconSearch = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
  </svg>
);
const IconX = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
  </svg>
);

// Lazy load non-critical components (desktop-only or below-fold)
const Breadcrumbs = lazy(() => import("@/components/Breadcrumbs"));
const PageHero = lazy(() => import("@/components/PageHero"));
const Footer = lazy(() => import("@/components/Footer"));

// Desktop filters - lazy loaded since hidden on mobile  

// months will be translated inside the component

const Destinos = () => {
  const { t, locale, localePath } = useTranslation();
  
  const filters = useListFilters({ defaultCountry: "ES" });
  const f = filters.values;
  const [displayCount, setDisplayCount] = usePageState<number>("displayCount", 30);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { prefetchDestination } = usePrefetch();
  const prefetchedCards = useRef<Set<string>>(new Set());

  const { data: cities, isLoading, error } = useQuery({
    queryKey: ["destinations"],
    queryFn: async () => {
      // Parallel fetch: destinations MV + city images
      const [destinationsRes, cityImagesRes] = await Promise.all([
        supabase
          .from("mv_destinations_cards")
          .select("*")
          .order("event_count", { ascending: false }),
        supabase
          .from("lite_tbl_city_mapping")
          .select("ticketmaster_city, imagen_ciudad")
          .not("imagen_ciudad", "is", null)
      ]);
      
      if (destinationsRes.error) {
        console.error("Error fetching destinations:", destinationsRes.error);
        throw destinationsRes.error;
      }
      
      const destinations = destinationsRes.data || [];
      
      // Build city image map
      const cityImageMap = new Map<string, string>();
      if (cityImagesRes.data && Array.isArray(cityImagesRes.data)) {
        cityImagesRes.data.forEach((city) => {
          if (city.ticketmaster_city && city.imagen_ciudad) {
            cityImageMap.set(city.ticketmaster_city.toLowerCase(), city.imagen_ciudad);
          }
        });
      }
      
      return destinations.map((dest: any) => ({
        ...dest,
        ciudad_imagen: dest.city_name ? cityImageMap.get(dest.city_name.toLowerCase()) || null : null
      }));
    },
    // Use longer cache TTL - data is from materialized view, refreshed periodically
    staleTime: CACHE_TTL.destinations,
    gcTime: CACHE_TTL.destinations * 2,
  });

  const heroImage = cities?.[0]?.sample_image_url || cities?.[0]?.sample_image_standard_url;

  const cityCountry = (c: any): string => c.country_code || "ES";
  const countries = useMemo(() => countCountries((cities || []).map(cityCountry)), [cities]);
  const inCountry = useMemo(
    () => (cities || []).filter((c: any) => f.country === "all" || cityCountry(c) === f.country),
    [cities, f.country],
  );
  const genres = useMemo(() => uniqueSorted(inCountry.flatMap((c: any) => c.genres || [])), [inCountry]);
  const artists = useMemo(() => uniqueSorted(inCountry.flatMap((c: any) => c.top_artists || [])), [inCountry]);

  const filteredCities = useMemo(() => {
    return inCountry.filter((city: any) =>
      matchesSearch(city.city_name, f.q) &&
      (f.genre === "all" || city.genres?.includes(f.genre)) &&
      (f.artist === "all" || city.top_artists?.includes(f.artist))
    );
  }, [inCountry, f.q, f.genre, f.artist]);

  const displayedCities = useMemo(() => filteredCities.slice(0, displayCount), [filteredCities, displayCount]);

  // Bloques por país (España primero), con enlace a la página de cada país
  const groupByCountry = (list: any[]) => {
    const order = countries.map((c) => c.code);
    const groups = new Map<string, any[]>();
    list.forEach((c) => { const k = cityCountry(c); groups.set(k, [...(groups.get(k) || []), c]); });
    return [...groups.entries()].sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0]));
  };
  const mobileGroups = useMemo(() => groupByCountry(filteredCities), [filteredCities, countries]);
  const desktopGroups = useMemo(() => groupByCountry(displayedCities), [displayedCities, countries]);
  const countryHeader = (code: string, n: number) => (
    <div className="flex items-baseline justify-between gap-3 mt-6 mb-3 first:mt-0">
      <h2 className="text-lg md:text-xl font-bold text-foreground">
        {countryName(code, locale)} <span className="text-sm font-normal text-muted-foreground">· {n} {t("ciudades")}</span>
      </h2>
      <Link to={localePath(`/pais/${countryToSlug(code)}`)} className="text-sm font-semibold text-accent hover:underline shrink-0">
        {t("Ver país")} →
      </Link>
    </div>
  );

  // Native IntersectionObserver for load more (replaces react-intersection-observer)
  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && displayedCities.length < filteredCities.length) {
          setDisplayCount(prev => Math.min(prev + 30, filteredCities.length));
        }
      },
      { threshold: 0 }
    );
    
    observer.observe(element);
    return () => observer.disconnect();
  }, [displayedCities.length, filteredCities.length]);

  // Prefetch handler for desktop cards
  const handleCardPrefetch = useCallback((citySlug: string) => {
    if (!prefetchedCards.current.has(citySlug)) {
      prefetchedCards.current.add(citySlug);
      prefetchDestination(citySlug);
    }
  }, [prefetchDestination]);

  const jsonLd = cities && cities.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": locale === 'en' ? "Music Event Destinations in Spain and Europe" : "Destinos de Eventos en España y Europa",
    "description": locale === 'en' ? "Cities with music events in Spain and Europe" : "Ciudades con eventos musicales en España y Europa",
    "numberOfItems": cities.length,
    "itemListElement": cities.slice(0, 20).map((city: any, index: number) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "City",
        "name": city.city_name,
        "url": `https://feelomove.com/destinos/${city.city_slug || encodeURIComponent(city.city_name)}`,
        "description": `${city.event_count} eventos musicales en ${city.city_name}`
      }
    }))
  } : null;

  return (
    <>
      <SEOHead
        title={locale === 'en' ? "Music Destinations in Spain and Europe - Events by City" : "Destinos Musicales en España y Europa - Eventos por Ciudad"}
        description={locale === 'en' ? "Explore concerts and festivals in Madrid, Barcelona, Valencia and more. Find music events near you." : "Explora conciertos y festivales en Madrid, Barcelona, Valencia y más. Encuentra eventos musicales cerca de ti."}
        canonical={locale === 'en' ? "/en/destinations" : "/destinos"}
        keywords="destinos musicales españa, eventos madrid, conciertos barcelona, festivales valencia"
        pageType="CollectionPage"
        jsonLd={jsonLd || undefined}
        breadcrumbs={[
          { name: t("Inicio"), url: "/" },
          { name: t("Destinos") }
        ]}
      />
      <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 py-8 mt-16">
        
        {/* Breadcrumbs - Hidden on mobile, lazy loaded */}
        <div className="mb-4 hidden md:block" style={{ minHeight: '20px' }}>
          <Suspense fallback={<div className="h-5" />}>
            <Breadcrumbs />
          </Suspense>
        </div>
        
        {/* Hero Image - Hidden on mobile for faster results, lazy loaded */}
        <div className="hidden md:block" style={{ minHeight: '340px' }}>
          <Suspense fallback={<div className="h-[340px] bg-muted/20 rounded-2xl animate-pulse" />}>
            <PageHero 
              title={t("Destinos Musicales en España y Europa")} 
              subtitle={t("Conciertos y festivales por ciudad")}
              imageUrl={heroImage} 
              priority={true}
            />
          </Suspense>
          
          <h2 className="text-xl md:text-2xl font-semibold text-foreground mt-6 mb-4">
            {t("Ciudades destacadas con eventos musicales en España y Europa")}
          </h2>
          
          <p className="text-muted-foreground leading-relaxed mb-8 content-auto">
            {t("Explora eventos musicales en las mejores ciudades de España y Europa.")}
          </p>
        </div>

        {/* Mobile: LCP-optimized Title - Renders INSTANTLY without waiting for data */}
        <h1 
          className="md:hidden text-xl font-bold text-foreground mb-4"
          style={{ 
            minHeight: '28px',
            contain: 'layout style',
          }}
        >
          {t("Destinos")} {!isLoading && filteredCities ? `(${filteredCities.length})` : ''}
        </h1>

        <ListFilters
          state={filters}
          countries={countries}
          genres={genres}
          artists={artists}
          showAvailable={false}
          searchPlaceholder={t("Buscar destino...")}
        />

        {/* Content container with stable dimensions to prevent CLS */}
        <div 
          style={{ 
            minHeight: 'calc(100vh - 280px)',
            contain: 'layout',
          }}
        >
          {isLoading ? (
            <>
              {/* Mobile: List Skeletons with stable height */}
              <div className="md:hidden">
                {Array.from({ length: 10 }).map((_, i) => <DestinationListCardSkeleton key={i} />)}
              </div>
              {/* Desktop: Card Grid Skeletons */}
              <div className="hidden md:grid grid-cols-3 gap-4">
                {Array.from({ length: 12 }).map((_, i) => <DestinationListCardSkeleton key={i} />)}
              </div>
            </>
          ) : filteredCities.length === 0 ? (
            <div className="text-center py-16"><p className="text-xl text-muted-foreground">{t('No se encontraron destinos')}</p></div>
          ) : (
            <>
              {/* Móvil: lista por país */}
              <div className="md:hidden">
                {mobileGroups.map(([code, list]) => (
                  <section key={code}>
                    {countryHeader(code, list.length)}
                    <div className="-mx-4">
                      {list.map((city: any, i: number) => (
                        <DestinationListCard key={city.city_name} city={city} priority={i < 5} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>

            {/* Desktop: 3-Column List Layout - Spacious design */}
            <div className="hidden md:block">
            {desktopGroups.map(([code, list]) => (
            <section key={code}>
            {countryHeader(code, list.length)}
            <div className="grid grid-cols-3 gap-4">
              {list.map((city: any) => {
                const citySlug = city.city_slug || encodeURIComponent(city.city_name);
                const topArtists = city.top_artists?.slice(0, 3)?.join(' · ') || '';
                
                return (
                  <Link 
                    key={city.city_name} 
                    to={localePath(`/destinos/${citySlug}`)} 
                    className="group flex items-center justify-between gap-4 px-5 py-5 bg-card border-2 border-foreground rounded-2xl transition-all duration-200 ease-out hover:bg-[#00FF8F] hover:-translate-y-1 hover:shadow-lg"
                    title={`${t('Descubrir eventos en')} ${city.city_name}`}
                    onMouseEnter={() => handleCardPrefetch(citySlug)}
                  >
                    {/* Left: City Name + Artists */}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-foreground text-xl truncate group-hover:text-black transition-colors duration-200">
                        {cityLabel(city.city_name, locale)}
                      </h3>
                      {topArtists && (
                        <p className="text-sm text-accent font-medium truncate mt-1 group-hover:text-black/70 transition-colors duration-200">
                          {topArtists}
                        </p>
                      )}
                    </div>
                    
                    {/* Right: Event Count Badge */}
                    <span className="flex-shrink-0 font-bold text-base px-4 py-2 rounded-full bg-foreground text-background group-hover:bg-black group-hover:text-[#00FF8F] transition-colors duration-200">
                      {city.event_count}
                    </span>
                  </Link>
                );
              })}
            </div>
            </section>
            ))}
            </div>
              {displayedCities.length < filteredCities.length && (
                <div ref={loadMoreRef} className="flex justify-center items-center py-12">
                  <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Suspense fallback={<div style={{ minHeight: '256px', contentVisibility: 'auto', containIntrinsicSize: '0 256px' }} />}>
        <Footer />
      </Suspense>
    </div>
    </>
  );
};

export default Destinos;
