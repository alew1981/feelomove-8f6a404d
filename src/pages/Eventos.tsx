import { useMemo, useCallback } from "react";
import Navbar from "@/components/Navbar";
import Breadcrumbs from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import EventCard from "@/components/EventCard";
import EventCardSkeleton from "@/components/EventCardSkeleton";
import ListFilters from "@/components/ListFilters";
import LoadMore from "@/components/LoadMore";
import { useListFilters } from "@/hooks/useListFilters";
import { useServerEvents, useEventFacets } from "@/hooks/useServerEvents";
import { monthOptions } from "@/lib/listFilters";
import { useTranslation } from "@/hooks/useTranslation";

const Eventos = () => {
  const { t, locale } = useTranslation();
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "date-asc" });
  const f = filters.values;
  // Conciertos y festivales paginados en el servidor (24 cada vez)
  const base = useMemo(() => ({}), []);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useServerEvents(base, f);
  const { data: facets } = useEventFacets(base, f.country);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const displayedEvents: any[] = useMemo(() => (data?.pages || []).flatMap((p) => p.rows), [data]);
  const filteredAndSortedEvents = displayedEvents;
  const loadMore = useCallback(() => { fetchNextPage(); }, [fetchNextPage]);
  const countries = facets?.countries ?? [];
  const countryCities = facets?.cities ?? [];
  const artists = facets?.artists ?? [];
  const monthOpts = useMemo(() => monthOptions(facets?.months ?? [], locale), [facets, locale]);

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
          eventCities={facets?.top_cities}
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
            
            <LoadMore hasMore={!!hasNextPage} loading={isFetchingNextPage} onLoadMore={loadMore} />
          </>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Eventos;