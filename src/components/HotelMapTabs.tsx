import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { nuiteeCityUrl } from "@/lib/hotelDeeplink";
import { track } from "@/lib/track";
import { Building2, MapPin, Check, ChevronDown, ArrowRight } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import LazyHotelCard from "./LazyHotelCard";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface HotelData {
  hotel_id: string;
  hotel_name: string;
  hotel_main_photo: string;
  hotel_description: string;
  hotel_stars: number;
  hotel_rating: number;
  hotel_reviews: number;
  price: number;
  selling_price: number;
  distance_km: number;
  facility_names_es?: string[];
}

interface HotelMapTabsProps {
  hotels: HotelData[];
  mapWidgetHtml: string | null;
  onAddHotel: (hotel: HotelData) => void;
  checkinDate?: string;
  checkoutDate?: string;
  eventName?: string;
  ticketsSelected?: boolean;
  selectedHotelId?: string | null;
  venueCity?: string;
  stay22Accommodations?: string | null;
  stay22Activities?: string | null;
}

type TabId = "hotels" | "map" | "accommodations" | "activities";

// SEO text block component
const SeoTextBlock = ({ title, description }: { title: string; description: string }) => (
  <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 flex items-start gap-3 mb-4">
    <MapPin className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
    <div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground mt-1">{description}</p>
    </div>
  </div>
);

const IframeBox = ({ src, title }: { src: string; title: string }) => (
  <div className="rounded-xl overflow-hidden border-2 border-border">
    <iframe
      src={src}
      title={title}
      className="w-full h-[420px] sm:h-[700px] border-0"
      allow="geolocation"
      allowFullScreen
      loading="lazy"
    />
  </div>
);

const HotelMapTabs = ({
  hotels,
  mapWidgetHtml,
  onAddHotel,
  checkinDate,
  checkoutDate,
  eventName,
  ticketsSelected = false,
  selectedHotelId = null,
  venueCity = "",
  stay22Accommodations = null,
  stay22Activities = null,
}: HotelMapTabsProps) => {
  const [sortBy, setSortBy] = useState<string>("price-asc");
  const [starFilter, setStarFilter] = useState<number | null>(null);

  const isMobile = useIsMobile();
  const { t, locale } = useTranslation();
  
  // Determine if we have hotel card data to show
  const hasHotelCards = hotels.length > 0;
  const hasMapContent = !!mapWidgetHtml;
  const hasAccommodationsContent = !!stay22Accommodations;
  const hasActivitiesContent = !!stay22Activities;
  
  // Default tab: always show "Feelomove Recomienda" (hotels) first
  const getDefaultTab = (): TabId => "hotels";
  
  const [activeTab, setActiveTab] = useState<TabId>(getDefaultTab);
  const cityDisplay = venueCity || t("la zona");

  // Búsqueda de la ciudad en nuestra web de reservas (Nuitee): solo si la ciudad tiene place_id
  const { data: placeId } = useQuery({
    queryKey: ["city-place-id", venueCity],
    enabled: !!venueCity,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("lite_tbl_city_mapping")
        .select("place_id")
        .eq("ticketmaster_city", venueCity)
        .not("place_id", "is", null)
        .limit(1)
        .maybeSingle();
      return (data?.place_id as string | null) ?? null;
    },
  });
  const cityHotelsUrl = nuiteeCityUrl({ placeId, checkin: checkinDate, checkout: checkoutDate, locale });

  const filteredAndSortedHotels = useMemo(() => {
    let filtered = [...hotels];
    
    // Apply star filter
    if (starFilter !== null) {
      filtered = filtered.filter((hotel) => hotel.hotel_stars === starFilter);
    }
    
    // Apply sorting
    switch (sortBy) {
      case "price-asc":
        filtered.sort((a, b) => (a.selling_price || a.price || 0) - (b.selling_price || b.price || 0));
        break;
      case "price-desc":
        filtered.sort((a, b) => (b.selling_price || b.price || 0) - (a.selling_price || a.price || 0));
        break;
      case "distance-asc":
        filtered.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
        break;
      case "rating-desc":
        filtered.sort((a, b) => (b.hotel_rating || b.hotel_stars || 0) - (a.hotel_rating || a.hotel_stars || 0));
        break;
      case "stars-desc":
        filtered.sort((a, b) => (b.hotel_stars || 0) - (a.hotel_stars || 0));
        break;
    }
    return filtered;
  }, [hotels, sortBy, starFilter]);

  // Etiquetas "Más barato" y "Más cerca" (una de cada, sobre todos los hoteles)
  const { cheapestId, closestId } = useMemo(() => {
    const priced = hotels.filter((h) => (h.selling_price || h.price || 0) > 0);
    const cheapest = priced.reduce<typeof hotels[number] | null>((m, h) => (!m || (h.selling_price || h.price) < (m.selling_price || m.price) ? h : m), null);
    const located = hotels.filter((h) => (h.distance_km || 0) > 0);
    const closest = located.reduce<typeof hotels[number] | null>((m, h) => (!m || h.distance_km < m.distance_km ? h : m), null);
    return {
      cheapestId: cheapest?.hotel_id ?? null,
      closestId: closest && closest.hotel_id !== cheapest?.hotel_id ? closest.hotel_id : null,
    };
  }, [hotels]);

  // Get available star ratings from hotels
  const availableStars = useMemo(() => {
    const stars = new Set(hotels.map((h) => h.hotel_stars).filter((s) => s > 0));
    return Array.from(stars).sort((a, b) => b - a);
  }, [hotels]);

  // Tab labels without icons
  const labels = {
    hotels: t("Feelomove recomienda"),
    accommodations: `+ ${t('Hoteles en')} ${cityDisplay}`,
    activities: t("Actividades"),
    map: t("Mapa"),
  };

  // SEO texts for each tab
  const seoTexts = {
    hotels: {
      title: "Hoteles cerca del evento",
      description: `Encuentra los mejores hoteles cerca de ${eventName || "el evento"} ordenados por distancia al venue.`,
    },
    accommodations: {
      title: `Buscar hoteles en ${cityDisplay}`,
      description: `Explora más opciones de alojamiento en ${cityDisplay} directamente en el mapa interactivo.`,
    },
    activities: {
      title: `Actividades y experiencias`,
      description: `Descubre tours, actividades y experiencias únicas para complementar tu viaje a ${eventName || "el evento"}.`,
    },
    map: {
      title: "Buscar hoteles en el mapa",
      description: `Explora alojamientos cerca del evento directamente en el mapa interactivo.`,
    },
  };

  // Note: hasMapContent, hasAccommodationsContent, hasActivitiesContent defined above

  // Mobile: check which dropdown group is active
  const isHotelsDropdownActive = activeTab === "hotels" || activeTab === "accommodations";
  const isActivitiesDropdownActive = activeTab === "activities" || activeTab === "map";

  // Get current label for mobile dropdowns
  const getHotelsDropdownLabel = () => {
    if (activeTab === "hotels") return labels.hotels;
    if (activeTab === "accommodations") return labels.accommodations;
    return labels.hotels;
  };

  const getActivitiesDropdownLabel = () => {
    if (activeTab === "activities") return labels.activities;
    if (activeTab === "map") return labels.map;
    return labels.activities;
  };

  // Desktop tab button component
  const TabButton = ({ tabId, label, isActive }: { tabId: TabId; label: string; isActive: boolean }) => (
    <button
      onClick={() => setActiveTab(tabId)}
      className={`px-5 py-3 text-sm font-semibold whitespace-nowrap transition-all duration-200 rounded-lg ${
        isActive
          ? "bg-accent text-white shadow-lg"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      }`}
      role="tab"
      aria-selected={isActive}
    >
      {label}
    </button>
  );

  // Mobile dropdown button component
  const MobileDropdown = ({
    isActive,
    currentLabel,
    children,
  }: {
    isActive: boolean;
    currentLabel: string;
    children: React.ReactNode;
  }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={`flex-1 px-4 py-3 text-sm font-semibold transition-all duration-200 rounded-lg flex items-center justify-between gap-2 ${
            isActive
              ? "bg-accent text-white shadow-lg"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
        >
          <span className="truncate">{currentLabel}</span>
          <ChevronDown className="h-4 w-4 flex-shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="start" 
        className="min-w-[200px] bg-card border-2 border-border shadow-xl z-50"
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
              selectedHotelId ? "bg-accent text-accent-foreground" : "bg-foreground text-background"
            }`}
          >
            {selectedHotelId ? <Check className="h-4 w-4" /> : "2"}
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold">{t('Completa tu pack con un hotel')}</h2>
            {selectedHotelId && (
              <p className="text-sm text-foreground flex items-center gap-1 mt-0.5">
                <Check className="h-3 w-3 text-accent" />
                {t('Hotel añadido al pack')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="w-full">
        {/* Mobile: Two dropdowns */}
        {isMobile ? (
          <div className="flex gap-2 mb-4">
            {/* Dropdown 1: Feelomove Hoteles + Hoteles en ciudad */}
            <MobileDropdown isActive={isHotelsDropdownActive} currentLabel={getHotelsDropdownLabel()}>
              <DropdownMenuItem
                onClick={() => setActiveTab("hotels")}
                className={`px-4 py-3 cursor-pointer transition-colors ${
                  activeTab === "hotels" ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                }`}
              >
                {labels.hotels}
              </DropdownMenuItem>
              {hasAccommodationsContent && (
                <DropdownMenuItem
                  onClick={() => setActiveTab("accommodations")}
                  className={`px-4 py-3 cursor-pointer transition-colors ${
                    activeTab === "accommodations" ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                  }`}
                >
                  {labels.accommodations}
                </DropdownMenuItem>
              )}
            </MobileDropdown>

            {/* Dropdown 2: Actividades + Mapa */}
            {(hasActivitiesContent || hasMapContent) && (
              <MobileDropdown isActive={isActivitiesDropdownActive} currentLabel={getActivitiesDropdownLabel()}>
                {hasActivitiesContent && (
                  <DropdownMenuItem
                    onClick={() => setActiveTab("activities")}
                    className={`px-4 py-3 cursor-pointer transition-colors ${
                      activeTab === "activities" ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                    }`}
                  >
                    {labels.activities}
                  </DropdownMenuItem>
                )}
                {hasMapContent && (
                  <DropdownMenuItem
                    onClick={() => setActiveTab("map")}
                    className={`px-4 py-3 cursor-pointer transition-colors ${
                      activeTab === "map" ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                    }`}
                  >
                    {labels.map}
                  </DropdownMenuItem>
                )}
              </MobileDropdown>
            )}
          </div>
        ) : (
          /* Desktop: All tabs visible */
          <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
            <TabButton tabId="hotels" label={labels.hotels} isActive={activeTab === "hotels"} />
            {hasAccommodationsContent && (
              <TabButton tabId="accommodations" label={labels.accommodations} isActive={activeTab === "accommodations"} />
            )}
            {hasActivitiesContent && (
              <TabButton tabId="activities" label={labels.activities} isActive={activeTab === "activities"} />
            )}
            {hasMapContent && (
              <TabButton tabId="map" label={labels.map} isActive={activeTab === "map"} />
            )}
          </div>
        )}

        {/* Content */}
        {activeTab === "hotels" && (
          <div>
            {hotels.length > 0 ? (
              <>
                {(() => {
                  // Ventas (fase 3): aviso si quedan menos de 8 hoteles con precio esa noche
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const priced = hotels.filter((h: any) => Number(h.selling_price || h.price || 0) > 0).length;
                  return priced > 0 && priced < 8 ? (
                    <p className="mb-3 text-sm font-semibold text-foreground">
                      {locale === 'en' ? 'Few hotels left that night' : 'Quedan pocos hoteles esa noche'}
                    </p>
                  ) : null;
                })()}
                {/* Móvil: una sola fila de chips para ordenar (antes, filtro de estrellas + desplegable a todo el ancho) */}
                <div className="sm:hidden flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 mb-3" role="group" aria-label={t("Ordenar por")}>
                  {([
                    ["price-asc", locale === 'en' ? 'Cheapest' : 'Más baratos'],
                    ["distance-asc", locale === 'en' ? 'Closest' : 'Más cerca'],
                    ["rating-desc", locale === 'en' ? 'Best rated' : 'Mejor nota'],
                    ["stars-desc", locale === 'en' ? 'Most stars' : 'Más estrellas'],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSortBy(value)}
                      aria-pressed={sortBy === value}
                      className={`shrink-0 h-9 px-3.5 rounded-full text-sm font-semibold border transition-colors ${sortBy === value ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="max-sm:hidden flex flex-wrap items-center justify-between gap-3 mb-4">
                  {/* Star filter */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setStarFilter(null)}
                      className={`px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                        starFilter === null
                          ? "bg-accent text-white"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      {t('Todos')}
                    </button>
                    {availableStars.map((stars) => (
                      <button
                        key={stars}
                        onClick={() => setStarFilter(stars)}
                        className={`px-3 py-2 text-sm font-medium rounded-lg transition-all flex items-center gap-1 ${
                          starFilter === stars
                            ? "bg-accent text-white"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                        }`}
                      >
                        {stars} {"★".repeat(stars)}
                      </button>
                    ))}
                  </div>
                  
                  {/* Sort selector */}
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-full sm:w-64 h-11 text-sm border-2 border-border bg-card font-medium shadow-sm">
                      <SelectValue placeholder={t("Ordenar por")} />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-2 w-full min-w-[240px] z-50">
                      <SelectItem value="distance-asc" className="text-sm py-3">
                        {t('Distancia (más cercano)')}
                      </SelectItem>
                      <SelectItem value="price-asc" className="text-sm py-3">
                        {t('Precio (menor a mayor)')}
                      </SelectItem>
                      <SelectItem value="price-desc" className="text-sm py-3">
                        {t('Precio (mayor a menor)')}
                      </SelectItem>
                      <SelectItem value="rating-desc" className="text-sm py-3">
                        {t('Valoración (mejor puntuada)')}
                      </SelectItem>
                      <SelectItem value="stars-desc" className="text-sm py-3">
                        {t('Estrellas (más estrellas)')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {filteredAndSortedHotels.length > 0 ? (
                  <div className="flex overflow-x-auto snap-x snap-mandatory scroll-px-4 gap-3 -mx-4 px-4 pb-2 scrollbar-hide sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                    {filteredAndSortedHotels.map((hotel, index) => (
                      <div key={hotel.hotel_id} className="w-[84%] shrink-0 snap-start sm:w-auto sm:shrink">
                      <LazyHotelCard
                        hotel={hotel}
                        onAddHotel={onAddHotel}
                        checkinDate={checkinDate}
                        checkoutDate={checkoutDate}
                        eventName={eventName}
                        showTicketHint={ticketsSelected}
                        isAdded={selectedHotelId === hotel.hotel_id}
                        index={index}
                        badge={hotel.hotel_id === cheapestId ? "cheapest" : hotel.hotel_id === closestId ? "closest" : null}
                      />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-muted/30 rounded-xl border-2 border-dashed border-border">
                    <p className="text-muted-foreground font-medium">No hay hoteles de {starFilter} estrellas disponibles</p>
                    <button
                      onClick={() => setStarFilter(null)}
                      className="mt-2 text-sm text-accent hover:underline"
                    >
                      Ver todos los hoteles
                    </button>
                  </div>
                )}
                {cityHotelsUrl && (
                  <a
                    href={cityHotelsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track("click_hotel", { placement: "city_search" })}
                    className="mt-4 w-full sm:w-auto inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl border-2 border-foreground text-[15px] font-bold text-foreground hover:bg-foreground hover:text-background transition-colors"
                  >
                    <Building2 className="h-4 w-4" />
                    {t("Ver más hoteles en")} {cityDisplay}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                {/* Mapa siempre visible debajo de las cards (pedido por Alex 2026-12-06) */}
                {hasMapContent && (
                  <div className="mt-6">
                    <div className="flex items-center gap-2 mb-3">
                      <MapPin className="h-5 w-5 text-accent" />
                      <h3 className="text-base sm:text-lg font-bold">{t("Más hoteles en el mapa")}</h3>
                    </div>
                    <IframeBox
                      src={mapWidgetHtml!}
                      title={`Mapa de hoteles cerca de ${eventName || "el evento"}`}
                    />
                  </div>
                )}
              </>
            ) : hasMapContent ? (
              <div className="space-y-4">
                <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Buscar hoteles en el mapa</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Explora alojamientos cerca del evento directamente en el mapa interactivo.
                    </p>
                  </div>
                </div>
                <IframeBox
                  src={mapWidgetHtml!}
                  title={`Mapa de hoteles cerca de ${eventName || "el evento"}`}
                />
              </div>
            ) : (
              <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-border">
                <Building2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
                <p className="text-muted-foreground font-medium">No hay hoteles seleccionados para este evento</p>
                <p className="text-xs text-muted-foreground/70 mt-1 mb-4">Busca alojamiento directamente en {cityDisplay}</p>
                {cityHotelsUrl && (
                  <a
                    href={cityHotelsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-white font-semibold rounded-lg hover:bg-accent/90 transition-colors"
                  >
                    <Building2 className="h-4 w-4" />
                    Ver hoteles en {cityDisplay}
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "map" && mapWidgetHtml && (
          <div>
            <SeoTextBlock title={seoTexts.map.title} description={seoTexts.map.description} />
            <IframeBox src={mapWidgetHtml} title={`Mapa de hoteles cerca de ${eventName || "el evento"}`} />
          </div>
        )}

        {activeTab === "accommodations" && stay22Accommodations && (
          <div>
            <SeoTextBlock title={seoTexts.accommodations.title} description={seoTexts.accommodations.description} />
            <IframeBox src={stay22Accommodations} title={`Hoteles y apartamentos en ${cityDisplay}`} />
          </div>
        )}

        {activeTab === "activities" && stay22Activities && (
          <div>
            <SeoTextBlock title={seoTexts.activities.title} description={seoTexts.activities.description} />
            <IframeBox src={stay22Activities} title={`Actividades y experiencias en ${cityDisplay}`} />
          </div>
        )}
      </div>
    </div>
  );
};

export default HotelMapTabs;
