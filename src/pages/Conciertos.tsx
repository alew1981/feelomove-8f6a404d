import { SEASON } from "@/lib/season";
import ListFilters from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { monthOptions } from "@/lib/listFilters";
import { useMemo, useCallback } from "react";
import { useServerEvents, useEventFacets } from "@/hooks/useServerEvents";
import LoadMore from "@/components/LoadMore";
import Navbar from "@/components/Navbar";
import Breadcrumbs from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import PageHero from "@/components/PageHero";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import { usePackMap } from "@/lib/listPack";
import EventListCard, { EventListCardSkeleton } from "@/components/EventListCard";

import { SEOHead } from "@/components/SEOHead";
import { useTranslation } from "@/hooks/useTranslation";

const Conciertos = () => {
  const { t, locale } = useTranslation();
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "date-asc" });
  const f = filters.values;
  // Conciertos paginados en el servidor: 24 cada vez, con filtros, búsqueda y orden en la BD
  const base = useMemo(() => ({ festival: false }), []);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useServerEvents(base, f);
  const { data: facets } = useEventFacets(base, f.country);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: any[] = useMemo(() => (data?.pages || []).flatMap((p) => p.rows), [data]);
  const total = data?.pages?.[0]?.count ?? events.length;
  const loadMore = useCallback(() => { fetchNextPage(); }, [fetchNextPage]);

  // Get first event image for hero
  const heroImage = events?.[0]?.image_large_url || events?.[0]?.image_standard_url;

  // Opciones de filtro (de una consulta ligera; las de ciudad dependen del país elegido)
  const countries = facets?.countries ?? [];
  const cities = facets?.cities ?? [];
  const genres = facets?.genres ?? [];
  const artists = facets?.artists ?? [];
  const monthYearOptions = useMemo(() => monthOptions(facets?.months ?? [], locale), [facets, locale]);
  const filteredAndSortedEvents = events;
  const displayedEvents = events;
  const packMap = usePackMap(displayedEvents.map((e: any) => e.id));

  // Generate JSON-LD for concerts list (ItemList with complete Event objects for Google)
  const jsonLd = events && events.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": locale === 'en' ? `Concerts in Spain and Europe ${SEASON}` : `Conciertos en España y Europa ${SEASON}`,
    "description": locale === 'en' ? "List of concerts and music events in Spain and Europe. Buy tickets and book hotels." : "Listado de conciertos y eventos musicales en España y Europa. Compra entradas y reserva hotel.",
    "url": "https://feelomove.com/conciertos",
    "numberOfItems": total,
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
        title={locale === 'en' ? `Concerts in Spain and Europe ${SEASON} — Tickets & Hotels` : `Conciertos en España y Europa ${SEASON} — Entradas y Hotel`}
        description={locale === 'en' ? `All concerts in Spain and Europe ${SEASON}. Tickets for Madrid, Barcelona, Amsterdam, Valencia and more. Book tickets + hotel at FEELOMOVE+.` : `Todos los conciertos en España y Europa ${SEASON}. Entradas para Madrid, Barcelona, Ámsterdam, Valencia y más. Reserva entrada + hotel en FEELOMOVE+.`}
        canonical={locale === 'en' ? "/en/tickets" : "/conciertos"}
        keywords={locale === 'en' ? `concerts spain ${SEASON}, concert tickets madrid, concerts barcelona, rock pop indie` : `conciertos españa ${SEASON}, entradas conciertos madrid, conciertos barcelona, rock pop indie`}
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
            <p className="text-sm text-muted-foreground">{total} {t("conciertos disponibles")}</p>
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
            eventCities={facets?.top_cities}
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
                  <EventListCard key={event.id} event={event} priority={index < 6} pack={packMap?.get(String(event.id))} list="conciertos" position={index + 1} />
                ))}
              </div>

              {/* Desktop: Grid View */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                {displayedEvents.map((event, index) => (
                  <EventCard key={event.id} event={event} priority={index < 4} />
                ))}
              </div>
              
              <LoadMore hasMore={!!hasNextPage} loading={isFetchingNextPage} onLoadMore={loadMore} />
            </>
          )}
        </div>
        <Footer />
      </div>
    </>
  );
};

export default Conciertos;
