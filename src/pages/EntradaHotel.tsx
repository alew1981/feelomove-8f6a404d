import { useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Breadcrumbs from "@/components/Breadcrumbs";
import { SEOHead } from "@/components/SEOHead";
import ListFilters from "@/components/ListFilters";
import LoadMore from "@/components/LoadMore";
import { useServerEvents, useEventFacets, useCheapestPack } from "@/hooks/useServerEvents";
import { useListFilters } from "@/hooks/useListFilters";
import { monthOptions } from "@/lib/listFilters";
import { getEventUrl } from "@/lib/eventUtils";
import { getOptimizedCardImage } from "@/lib/imagekitUtils";
import { track } from "@/lib/track";
import { formatEur, perPersonPrice } from "@/lib/packPricing";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";


interface Pack {
  id: string;
  slug: string;
  name: string;
  artist: string;
  city: string;
  venue: string;
  date: string;
  image: string | null;
  url: string;
  genre: string | null;
  country: string;
  isFestival: boolean;
  ticket: number;
  hotelName: string;
  hotelStars: number | null;
  hotelPrice: number; // habitación (2 personas), 1 noche
  hotelKm: number | null;
  hotelsCount: number;
  perPerson: number; // entrada + media habitación
}

const BUDGETS = [75, 100, 150, 200];

const km = (lat1?: number, lon1?: number, lat2?: number, lon2?: number) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371, r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};


/**
 * Entrada + hotel: eventos con entradas disponibles y el hotel más barato real (LiteAPI),
 * con el precio del pack por persona. Sustituye a la antigua página Inspiración.
 */
const EntradaHotel = () => {
  const { t, locale, localePath } = useTranslation();
  const eur = (n: number) => formatEur(n, locale);
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "price-asc" });
  const f = filters.values;
  const [params, setParams] = useSearchParams();
  const budget = Number(params.get("presupuesto")) || 0;
  const setBudget = (b: number) => {
    const next = new URLSearchParams(params);
    if (b && b !== budget) next.set("presupuesto", String(b)); else next.delete("presupuesto");
    setParams(next, { replace: true });
  };
  // Packs paginados en el servidor (mv_list_packs): 24 cada vez, filtros y orden en la BD
  const base = useMemo(() => ({ packs: true, budget: budget || undefined }), [budget]);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useServerEvents(base, { ...f, available: false });
  const { data: facets } = useEventFacets(base, f.country);
  const { data: cheapest = null } = useCheapestPack(base, f);
  const loadMore = useCallback(() => { fetchNextPage(); }, [fetchNextPage]);

  const list: Pack[] = useMemo(
    () =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (data?.pages || []).flatMap((p) => p.rows).map((e: any) => {
        const ticket = Number(e.price_min_incl_fees || 0);
        const hotelPrice = Number(e.hotel_price || 0);
        return {
          id: String(e.id), slug: e.slug, name: e.name, artist: e.artist_name || e.name,
          city: e.venue_city, venue: e.venue_name, date: e.event_date, image: e.image_standard_url,
          url: e.url, genre: e.genre, country: e.country_code, isFestival: !!e.is_festival,
          ticket, hotelName: e.hotel_name, hotelStars: e.hotel_stars, hotelPrice,
          hotelKm: km(e.venue_latitude, e.venue_longitude, e.hotel_latitude, e.hotel_longitude),
          hotelsCount: Number(e.hotels_with_price || 1),
          perPerson: e.per_person != null ? Number(e.per_person) : perPersonPrice(ticket, hotelPrice),
        };
      }),
    [data],
  );
  const total = data?.pages?.[0]?.count ?? list.length;

  const countries = facets?.countries ?? [];
  const cities = facets?.cities ?? [];
  const genres = facets?.genres ?? [];
  const months = useMemo(() => monthOptions(facets?.months ?? [], locale), [facets, locale]);

  const dateFmt = (d: string) =>
    new Date(d).toLocaleDateString(locale === "en" ? "en-GB" : "es-ES", { weekday: "short", day: "numeric", month: "short" });

  const title = locale === "en" ? "Concert ticket + hotel: total price per person" : "Entrada + hotel: precio total por persona";
  const description =
    locale === "en"
      ? "Concerts and festivals with tickets on sale and the cheapest hotel nearby. Compare the total price per person and book your getaway."
      : "Conciertos y festivales con entradas a la venta y el hotel más barato cerca. Compara el precio total por persona y organiza tu escapada.";

  const ticketBtn = "inline-flex items-center justify-center h-11 px-4 rounded-full text-sm font-bold transition-colors";

  return (
    <>
      <SEOHead
        title={`${title} | Feelomove`}
        description={description}
        canonical={locale === "en" ? "https://feelomove.com/en/ticket-and-hotel" : "https://feelomove.com/entrada-y-hotel"}
        pageType="CollectionPage"
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="container mx-auto px-4 py-8 mt-16">
          <div className="mb-4">
            <Breadcrumbs items={[{ name: locale === "en" ? "Home" : "Inicio", url: localePath("/") }, { name: t("Entrada + hotel") }]} />
          </div>

          <header className="mb-5">
            <h1 className="text-2xl md:text-4xl font-black text-foreground">{t("Entrada + hotel")}</h1>
            <p className="text-muted-foreground mt-2 max-w-2xl">
              {t("Eventos con entradas a la venta y el hotel más barato cerca, con el precio total por persona.")}
            </p>
          </header>

          <ListFilters
            state={filters}
            countries={countries}
            eventCities={facets?.top_cities}
            cities={cities}
            genres={genres}
            months={months}
            showAvailable={false}
            sortOptions={["price-asc", "date-asc", "date-desc"]}
            sortLabels={{ "price-asc": "Pack más barato" }}
            searchPlaceholder={t("Buscar eventos o artistas...")}
          />

          {/* Presupuesto por persona */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-4 px-4 md:mx-0 md:px-0 mb-4" role="group" aria-label={t("Presupuesto por persona")}>
            <span className="text-sm font-semibold text-muted-foreground shrink-0">{t("Presupuesto por persona")}:</span>
            {BUDGETS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBudget(b)}
                aria-pressed={budget === b}
                className={cn(
                  "shrink-0 h-11 md:h-10 px-4 rounded-full border text-sm font-semibold transition-colors",
                  budget === b ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:border-muted-foreground/50",
                )}
              >
                {t("hasta")} {b} €
              </button>
            ))}
          </div>

          {!isLoading && (
            <p className="text-sm text-muted-foreground mb-3">
              <strong className="text-foreground">{total}</strong> {t("planes")}
              {cheapest != null && <> · {t("desde")} <strong className="text-foreground">{eur(cheapest)}</strong> {t("por persona")}</>}
              {" · "}{t("Hotel: 1 noche, habitación para 2")}
            </p>
          )}

          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 md:h-28 rounded-xl bg-muted animate-pulse" />)}</div>
          ) : list.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-xl text-muted-foreground mb-2">{t("No se encontraron eventos")}</p>
              <p className="text-muted-foreground">{t("Prueba ajustando los filtros o la búsqueda")}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {list.map((p, i) => {
                const eventPath = localePath(getEventUrl(p.slug, p.isFestival));
                return (
                  <li key={p.id} className="rounded-xl border border-border bg-card overflow-hidden">
                    <div className="md:grid md:grid-cols-[minmax(0,1.6fr)_1fr_1fr_1fr_auto] md:items-stretch">
                      {/* Evento */}
                      <Link to={eventPath} className="flex gap-3 p-3 md:p-4 min-w-0 hover:bg-muted/40 transition-colors">
                        {p.image && (
                          <img src={getOptimizedCardImage(p.image)} alt={p.artist} width={96} height={72} loading={i < 4 ? "eager" : "lazy"} decoding="async"
                            className="w-20 h-16 md:w-24 md:h-[72px] rounded-lg object-cover shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-foreground leading-tight line-clamp-2">{p.artist}</p>
                          <p className="text-sm text-muted-foreground truncate">{p.city} · {dateFmt(p.date)}</p>
                          <p className="text-xs text-muted-foreground truncate">{p.venue}</p>
                        </div>
                      </Link>

                      {/* 3 columnas: entrada · hotel · pack */}
                      <div className="grid grid-cols-3 border-t border-border md:contents">
                        <div className="p-3 md:p-4 md:border-l border-border">
                          <p className="text-xs text-muted-foreground">{t("Entrada desde")}</p>
                          <p className="text-lg font-bold text-foreground">{eur(p.ticket)}</p>
                        </div>
                        <div className="p-3 md:p-4 border-l border-border min-w-0">
                          <p className="text-xs text-muted-foreground">{t("Hotel desde")} <span className="hidden sm:inline">{t("/ noche")}</span></p>
                          <p className="text-lg font-bold text-foreground">{eur(p.hotelPrice)}</p>
                          <p className="text-xs text-muted-foreground truncate" title={p.hotelName}>
                            {p.hotelStars ? `${"★".repeat(Math.round(p.hotelStars))} ` : ""}
                            {p.hotelKm != null ? `${p.hotelKm < 1 ? `${Math.round(p.hotelKm * 1000)} m` : `${p.hotelKm.toFixed(1)} km`}` : p.hotelName}
                          </p>
                        </div>
                        <div className="p-3 md:p-4 border-l border-border bg-accent/10">
                          <p className="text-xs text-muted-foreground">{t("Pack por persona")}</p>
                          <p className="text-lg font-black text-foreground">{eur(p.perPerson)}</p>
                          <p className="text-xs text-muted-foreground">{t("(2 entradas + habitación) ÷ 2")}</p>
                        </div>
                      </div>

                    {/* Acciones */}
                    <div className="grid grid-cols-2 gap-2 p-3 md:flex md:flex-col md:justify-center md:p-4 md:border-l md:border-border md:min-w-[170px]">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => track("click_ticket", { placement: "pack_list", event_id: p.id })}
                        className={`${ticketBtn} border-2 border-foreground text-foreground hover:bg-foreground hover:text-background`}
                      >
                        {t("Entradas")}
                      </a>
                      <Link
                        to={`${eventPath}#hotels-section`}
                        onClick={() => track("view_hotels", { placement: "pack_list", event_id: p.id })}
                        className={`${ticketBtn} bg-accent text-accent-foreground hover:bg-accent/90`}
                      >
                        {t("Ver hoteles")} ({p.hotelsCount})
                      </Link>
                    </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <LoadMore hasMore={!!hasNextPage} loading={isFetchingNextPage} onLoadMore={loadMore} />

          <p className="text-xs text-muted-foreground mt-6">
            {t("Precios orientativos actualizados a diario. El precio final se confirma en Ticketmaster y en la reserva del hotel.")}
          </p>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default EntradaHotel;
