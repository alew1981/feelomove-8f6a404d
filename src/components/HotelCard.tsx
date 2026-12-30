import { track } from "@/lib/track";
import { nuiteeHotelUrl } from "@/lib/hotelDeeplink";
import { formatEur } from "@/lib/packPricing";
import { useState, memo } from "react";
import { Button } from "@/components/ui/button";
import { MapPin, Check, Loader2, Footprints, Plus, ArrowRight } from "lucide-react";
import { getOptimizedCardImage } from "@/lib/imagekitUtils";
import { useTranslation } from "@/hooks/useTranslation";

interface HotelCardProps {
  hotel: {
    hotel_id: string;
    hotel_name: string;
    hotel_main_photo: string;
    hotel_thumbnail?: string;
    hotel_photos?: string[];
    hotel_description: string;
    hotel_stars: number;
    hotel_rating: number;
    hotel_reviews: number;
    price: number;
    selling_price: number;
    distance_km: number;
    facility_names_es?: string[];
    hotel_address?: string;
    hotel_city?: string;
  };
  onAddHotel: (hotel: any) => void;
  checkinDate?: string;
  checkoutDate?: string;
  eventName?: string;
  showTicketHint?: boolean;
  isAdded?: boolean;
  badge?: "cheapest" | "closest" | null;
  priority?: boolean;
}

// Helper to strip HTML tags
const stripHtml = (html: string): string => {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
};

/**
 * Optimized hotel image
 */
const HotelImage = memo(({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) => {
  const [hasError, setHasError] = useState(false);
  const fetchPriorityAttr = priority ? "high" : "low";

  return (
    <div className="relative w-full h-full aspect-video">
      <img
        src={hasError ? "/placeholder.svg" : src}
        alt={alt}
        className="w-full h-full object-cover"
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        {...({ fetchpriority: fetchPriorityAttr } as any)}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        width={450}
        height={253}
      />
    </div>
  );
});

HotelImage.displayName = "HotelImage";

const HotelCard = ({
  hotel,
  onAddHotel,
  checkinDate,
  checkoutDate,
  eventName,
  showTicketHint = false,
  isAdded = false,
  priority = false,
  badge = null,
}: HotelCardProps) => {
  const { t, locale } = useTranslation();
  const [showFullDescription, setShowFullDescription] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const h = hotel as any;
  const bookUrl = nuiteeHotelUrl({
    hotelId: hotel.hotel_id,
    checkin: h.checkin_date || checkinDate,
    checkout: h.checkout_date || checkoutDate,
    locale,
  });
  const [isLoading, setIsLoading] = useState(false);

  // Get rating text based on score
  const getRatingText = (rating: number): string => {
    if (rating >= 9) return t("Excelente");
    if (rating >= 8) return t("Muy bien");
    if (rating >= 7) return t("Bien");
    if (rating >= 6) return t("Aceptable");
    return t("Regular");
  };

  const imageUrl = hotel.hotel_main_photo?.includes("static.cupid.travel")
    ? `https://ik.imagekit.io/feelomove/Cupidhotels/${hotel.hotel_main_photo.split('?')[0]}?tr=w-600,h-400,fo-auto`
    : getOptimizedCardImage(hotel.hotel_main_photo);

  const pricePerNight = Number(hotel.selling_price || hotel.price || 0);
  const reviewScore = hotel.hotel_rating || hotel.hotel_stars;
  const reviewCount = hotel.hotel_reviews || 0;

  const defaultDesc = locale === "en" ? "Comfortable hotel near the venue" : "Hotel cómodo cerca del recinto";
  const rawDescription = stripHtml(hotel.hotel_description) || defaultDesc;
  const shortDescription = rawDescription.length > 100 ? rawDescription.substring(0, 100) + "..." : rawDescription;
  const distanceText = hotel.distance_km > 0 ? `${hotel.distance_km.toLocaleString(locale === "en" ? "en-GB" : "es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km` : "";
  // Ventas (fase 3): minutos andando si está a 2 km o menos (unos 12 min por km)
  const walkMin = hotel.distance_km > 0 && hotel.distance_km <= 2 ? Math.max(1, Math.round(hotel.distance_km * 12)) : null;

  const renderStars = (starCount: number) => {
    const stars = [];
    for (let i = 0; i < 5; i++) {
      stars.push(
        <span
          key={i}
          className={`text-base tracking-tighter ${i < starCount ? "text-orange-400" : "text-muted/40"}`}
        >
          ★
        </span>,
      );
    }
    return stars;
  };

  const handleAddClick = async () => {
    if (isAdded) return;
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 300));
    onAddHotel(hotel);
    track("add_to_pack", { hotel_name: (hotel as any).hotel_name ?? (hotel as any).name, hotel_price: (hotel as any).selling_price ?? (hotel as any).min_price });
    setIsLoading(false);
  };

  // Noche del concierto (fecha de entrada del hotel), para que se vea que es ESA noche
  const nightIso = (h.checkin_date || checkinDate || "").slice(0, 10);
  const nightLabel = nightIso
    ? new Date(nightIso + "T12:00:00").toLocaleDateString(locale === "en" ? "en-GB" : "es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "")
    : "";
  const hasPhoto = !!hotel.hotel_main_photo;
  const trackBook = (placement: string) => () =>
    track("click_hotel", { placement, hotel_name: hotel.hotel_name, hotel_price: pricePerNight });
  const scoreText = reviewScore > 0 ? Number(reviewScore).toFixed(1).replace(".", locale === "en" ? "." : ",") : "";

  // Tarjeta nueva (Alex 30/12: «dame un diseño que sea la leche»): la foto manda, el nombre va encima de la foto,
  // debajo lo que decide (a cuánto está, nota, precio de esa noche) y un solo botón. Toda la foto lleva al hotel.
  return (
    <article
      className={`group rounded-2xl bg-card overflow-hidden relative w-full flex flex-col border border-border shadow-[0_6px_24px_-12px_rgba(0,0,0,0.35)] transition-all ${isAdded ? "ring-2 ring-accent" : ""}`}
    >
      <a
        href={bookUrl || undefined}
        target="_blank"
        rel="noopener noreferrer"
        onClick={bookUrl ? trackBook("hotel_card_photo") : undefined}
        className="relative block aspect-[3/2] bg-foreground overflow-hidden"
        aria-label={`${locale === "en" ? "View hotel" : "Ver hotel"} ${hotel.hotel_name}`}
        tabIndex={-1}
      >
        {hasPhoto && (
          <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
            <HotelImage
              src={imageUrl || "/placeholder.svg"}
              alt={`${hotel.hotel_name} - Hotel ${hotel.hotel_stars > 0 ? hotel.hotel_stars + ` ${t("estrellas")}` : ""} ${t("en")} ${hotel.hotel_city || "España"}`}
              priority={priority}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/0" aria-hidden="true" />

        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
          {badge ? (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-accent text-accent-foreground shadow">
              {badge === "cheapest" ? t("Más barato") : t("Más cerca")}
            </span>
          ) : <span />}
          {scoreText && (
            <span className="min-w-[2.5rem] h-9 px-2 rounded-xl bg-white text-foreground font-extrabold text-base flex items-center justify-center shadow tabular-nums">
              {scoreText}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3.5 text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
          {/* Alex 30/12: distancia y nota sobre la foto, encima de las estrellas */}
          {(distanceText || reviewScore > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2 [text-shadow:none]">
              {distanceText && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/95 text-foreground px-2.5 py-1 text-[12px] font-bold">
                  {walkMin ? <Footprints className="h-3.5 w-3.5" aria-hidden="true" /> : <MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
                  {walkMin
                    ? (locale === "en" ? `${walkMin} min walk · ${distanceText}` : `${walkMin} min a pie · ${distanceText}`)
                    : (locale === "en" ? `${distanceText} to venue` : `a ${distanceText} del recinto`)}
                </span>
              )}
              {reviewScore > 0 && (
                <span className="inline-flex items-center rounded-full bg-black/55 backdrop-blur-sm text-white px-2.5 py-1 text-[12px] font-bold">
                  {getRatingText(reviewScore)}
                  {reviewCount > 0 && <span className="font-normal text-white/80">&nbsp;· {reviewCount.toLocaleString(locale === "en" ? "en-GB" : "es-ES")} {locale === "en" ? "reviews" : "opiniones"}</span>}
                </span>
              )}
            </div>
          )}
          {hotel.hotel_stars > 0 && (
            <p className="text-[13px] leading-none tracking-[0.15em] text-amber-300 mb-1" aria-label={`${hotel.hotel_stars} ${t("estrellas")}`}>
              {"★".repeat(Math.min(5, Math.round(hotel.hotel_stars)))}
            </p>
          )}
          <h3 className="text-lg sm:text-xl font-extrabold leading-tight line-clamp-2">{hotel.hotel_name}</h3>
        </div>
      </a>

      {isAdded && (
        <div className="absolute top-2.5 right-2.5 z-20 bg-accent text-accent-foreground rounded-full p-1.5 shadow">
          <Check className="h-4 w-4" />
        </div>
      )}

      <div className="flex-1 flex flex-col p-3.5 gap-2.5">
        <div className="mt-auto flex items-center justify-between gap-2">
          {pricePerNight > 0 ? (
            <>
              <p className="shrink-0 whitespace-nowrap text-[26px] min-[380px]:text-[28px] font-extrabold text-foreground tabular-nums leading-none">{formatEur(pricePerNight, locale)}</p>
              <p className="text-right text-[11px] leading-tight text-muted-foreground">
                <span className="block font-bold uppercase tracking-wide text-foreground/70">
                  {nightLabel ? (locale === "en" ? `Night of ${nightLabel}` : `Noche del ${nightLabel}`) : (locale === "en" ? "Per night" : "La noche")}
                </span>
                {locale === "en" ? "1 room · taxes incl." : "1 hab. · impuestos incl."}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">{locale === "en" ? "Rate not published yet" : "Precio aún no publicado"}</p>
          )}
        </div>
        {showTicketHint && (
          <span className="text-xs text-accent-foreground dark:text-accent font-medium -mt-1">{t("+ entradas seleccionadas")}</span>
        )}

        {/* Alex 30/12: «Al plan» no se entendía del todo → botón propio con el texto completo, debajo de Ver hotel */}
        <button
          type="button"
          onClick={handleAddClick}
          disabled={isLoading || isAdded}
          className={`order-last w-full h-11 rounded-xl border-2 text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${isAdded ? "border-accent bg-accent/15 text-foreground" : "border-border text-foreground hover:border-foreground"}`}
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {isAdded
            ? (locale === "en" ? "Added to your pack" : "Añadido a tu pack")
            : (locale === "en" ? "Add hotel to my pack" : "Añadir hotel a mi pack")}
        </button>
        {bookUrl && (
          <Button asChild className="w-full h-12 rounded-xl font-extrabold text-[15px] bg-accent text-accent-foreground hover:bg-accent/90">
            <a href={bookUrl} target="_blank" rel="noopener noreferrer" onClick={trackBook("hotel_card_primary")}>
              {locale === "en" ? "View hotel" : "Ver hotel"}
              <ArrowRight className="h-4 w-4 ml-1.5" aria-hidden="true" />
            </a>
          </Button>
        )}
      </div>
    </article>
  );
};

export default HotelCard;
