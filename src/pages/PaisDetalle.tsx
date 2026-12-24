import { useMemo } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageHero from "@/components/PageHero";
import { SEOHead } from "@/components/SEOHead";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import { usePackMap } from "@/lib/listPack";
import EventListCard, { EventListCardSkeleton } from "@/components/EventListCard";
import DestinationListCard, { DestinationListCardSkeleton } from "@/components/DestinationListCard";
import { supabase } from "@/integrations/supabase/client";
import { CACHE_TTL } from "@/lib/cacheClient";
import { COUNTRY_NAMES, countryFromSlug, countryName, countryToSlug } from "@/lib/listFilters";
import { useTranslation } from "@/hooks/useTranslation";
import ShareButton from "@/components/ShareButton";
import { NON_CONCERT_PATTERN } from "@/lib/nonConcert";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any; // MVs fuera de los tipos generados
const CITIES_SHOWN = 9;
const EVENTS_SHOWN = 12;

/**
 * Página de país: /pais/:pais (ES) y /en/country/:pais (EN).
 * Ciudades del país, próximos conciertos y accesos a los listados filtrados por país.
 */
const PaisDetalle = () => {
  const { pais = "" } = useParams<{ pais: string }>();
  const { t, locale, localePath } = useTranslation();
  const code = countryFromSlug(pais);
  const valid = !!code && code !== "all" && !!COUNTRY_NAMES[code];
  const slug = valid ? countryToSlug(code!) : "";
  const name = valid ? countryName(code!, locale) : "";

  const { data: cities, isLoading: loadingCities } = useQuery({
    queryKey: ["country-cities", code],
    enabled: valid,
    staleTime: CACHE_TTL.destinations,
    queryFn: async () => {
      const { data, error } = await db
        .from("mv_destinations_cards")
        .select("*")
        .eq("country_code", code!)
        .order("event_count", { ascending: false });
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  const { data: events, isLoading: loadingEvents } = useQuery({
    queryKey: ["country-events", code],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await db
        .from("mv_concerts_cards")
        .select("*").not("name", "imatch", NON_CONCERT_PATTERN)
        .eq("country_code", code!)
        .gte("event_date", new Date().toISOString())
        .order("event_date", { ascending: true })
        .limit(60);
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  const { data: festivalsCount = 0 } = useQuery({
    queryKey: ["country-festivals-count", code],
    enabled: valid,
    queryFn: async () => {
      const { count } = await db
        .from("mv_festivals_cards")
        .select("*", { count: "exact", head: true }).not("name", "imatch", NON_CONCERT_PATTERN)
        .eq("country_code", code!);
      return count || 0;
    },
  });

  // Países con destinos publicados (aparecen solos cuando se publica un mercado nuevo)
  const { data: liveCountries = [] } = useQuery({
    queryKey: ["countries-with-destinations"],
    staleTime: CACHE_TTL.destinations,
    queryFn: async () => {
      const { data } = await db.from("mv_destinations_cards").select("country_code");
      return Array.from(new Set((data || []).map((r: any) => r.country_code).filter(Boolean))) as string[];
    },
  });

  const stats = useMemo(() => {
    const list = cities || [];
    const concerts = list.reduce((s, c) => s + (c.concerts_count || 0), 0);
    const prices = list.map((c) => c.price_from).filter((p: any) => typeof p === "number" && p > 0);
    return { cities: list.length, concerts, priceFrom: prices.length ? Math.min(...prices) : null };
  }, [cities]);

  const upcoming = useMemo(
    () => (events || []).filter((e) => !e.sold_out).slice(0, EVENTS_SHOWN),
    [events],
  );
  const packMap = usePackMap(upcoming.map((e: any) => e.id));

  if (!valid) return <Navigate to={localePath("/destinos")} replace />;

  const otherCountries = Object.keys(COUNTRY_NAMES).filter((c) => c !== code && liveCountries.includes(c));
  const heroImage = cities?.[0]?.sample_image_url || cities?.[0]?.sample_image_standard_url;
  const title = locale === "en" ? `Concerts in ${name}: tickets and hotels` : `Conciertos en ${name}: entradas y hotel`;
  const description =
    locale === "en"
      ? `Upcoming concerts in ${name}${stats.cities ? ` across ${stats.cities} cities` : ""}. Find tickets and a hotel near the venue in one place.`
      : `Próximos conciertos en ${name}${stats.cities ? ` en ${stats.cities} ciudades` : ""}. Encuentra entradas y un hotel cerca del recinto en un solo sitio.`;
  const canonical = locale === "en" ? `https://feelomove.com/en/country/${slug}` : `https://feelomove.com/pais/${slug}`;

  const linkBtn = "inline-flex items-center justify-center min-h-[44px] px-5 rounded-full font-semibold text-sm transition-colors";

  return (
    <>
      <SEOHead
        title={title}
        description={description}
        canonical={canonical}
        pageType="CollectionPage"
        ogImage={heroImage || undefined}
        forceNoIndex={!loadingCities && stats.cities === 0}
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 mt-16">
          <div className="mb-4">
            <Breadcrumbs
              items={[
                { name: locale === "en" ? "Home" : "Inicio", url: localePath("/") },
                { name: t("Destinos"), url: localePath("/destinos") },
                { name },
              ]}
            />
          </div>

          <PageHero
            title={locale === "en" ? `Concerts in ${name}` : `Conciertos en ${name}`}
            imageUrl={heroImage}
            actions={<ShareButton title={locale === "en" ? `Concerts in ${name}` : `Conciertos en ${name}`} text={`${locale === "en" ? `Concerts in ${name}` : `Conciertos en ${name}`} · ${t("Entradas y hoteles en feelomove+")}`} contentType="country" />}
          />

          {/* Resumen del país */}
          <div className="mb-6 p-5 bg-muted/30 rounded-xl border border-border/50">
            <p className="text-muted-foreground leading-relaxed">
              {loadingCities ? (
                <>{t("Cargando...")}</>
              ) : (
                <>
                  <strong className="text-foreground">{stats.concerts} {t("conciertos")}</strong> {t("en")}{" "}
                  <strong className="text-foreground">{stats.cities} {t("ciudades")}</strong>
                  {festivalsCount > 0 && <> · <strong className="text-foreground">{festivalsCount} {t("festivales")}</strong></>}
                  {stats.priceFrom && <>. {t("Entradas desde")} <strong className="text-foreground">{stats.priceFrom}€</strong></>}.
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              <Link to={`${localePath("/conciertos")}?pais=${slug}`} className={`${linkBtn} bg-accent text-accent-foreground hover:bg-accent/90`}>
                {t("Ver todos los conciertos")}
              </Link>
              {festivalsCount > 0 && (
                <Link to={`${localePath("/festivales")}?pais=${slug}`} className={`${linkBtn} border border-border bg-card hover:bg-muted`}>
                  {t("Ver festivales")}
                </Link>
              )}
            </div>
          </div>

          {/* Ciudades */}
          <section className="mb-10">
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 className="text-xl md:text-2xl font-bold text-foreground">{t("Ciudades")}</h2>
              {stats.cities > CITIES_SHOWN && (
                <Link to={`${localePath("/destinos")}?pais=${slug}`} className="text-sm font-semibold text-accent hover:underline shrink-0">
                  {t("Ver todas")} ({stats.cities}) →
                </Link>
              )}
            </div>
            <div className="md:grid md:grid-cols-3 md:gap-4 -mx-4 md:mx-0">
              {loadingCities
                ? Array.from({ length: 6 }).map((_, i) => <DestinationListCardSkeleton key={i} />)
                : (cities || []).slice(0, CITIES_SHOWN).map((city, i) => (
                    <DestinationListCard key={city.city_name} city={city} priority={i < 3} />
                  ))}
            </div>
          </section>

          {/* Próximos conciertos */}
          <section className="mb-10">
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 className="text-xl md:text-2xl font-bold text-foreground">{t("Próximos conciertos")}</h2>
              <Link to={`${localePath("/conciertos")}?pais=${slug}`} className="text-sm font-semibold text-accent hover:underline shrink-0">
                {t("Ver todos")} →
              </Link>
            </div>
            {loadingEvents ? (
              <>
                <div className="md:hidden -mx-4">{Array.from({ length: 5 }).map((_, i) => <EventListCardSkeleton key={i} />)}</div>
                <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">{Array.from({ length: 4 }).map((_, i) => <EventCardSkeleton key={i} />)}</div>
              </>
            ) : upcoming.length === 0 ? (
              <p className="text-muted-foreground py-8">{t("No se encontraron eventos")}</p>
            ) : (
              <>
                <div className="md:hidden -mx-4">
                  {upcoming.map((event, i) => <EventListCard key={event.id} event={event} priority={i < 4} pack={packMap?.get(String(event.id))} list="pais" position={i + 1} />)}
                </div>
                <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-6">
                  {upcoming.map((event, i) => <EventCard key={event.id} event={event} priority={i < 4} />)}
                </div>
              </>
            )}
          </section>

          {/* Otros países */}
          {otherCountries.length > 0 && (
            <section className="mb-6">
              <h2 className="text-lg font-bold text-foreground mb-3">{t("Otros países")}</h2>
              <div className="flex flex-wrap gap-2">
                {otherCountries.map((c) => (
                  <Link key={c} to={localePath(`/pais/${countryToSlug(c)}`)} className={`${linkBtn} border border-border bg-card hover:bg-muted`}>
                    {countryName(c, locale)}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
        <Footer />
      </div>
    </>
  );
};

export default PaisDetalle;
