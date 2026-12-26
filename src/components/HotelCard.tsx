import { track } from "@/lib/track";
import { nuiteeHotelUrl } from "@/lib/hotelDeeplink";
import { formatEur } from "@/lib/packPricing";
import { useState, memo } from "react";
import { Button } from "@/components/ui/button";
import { MapPin, Check, Loader2 } from "lucide-react";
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

  return (
    <div
      className={`rounded-lg shadow-lg bg-card overflow-visible relative w-full transition-all ${isAdded ? "ring-2 ring-accent" : ""}`}
    >
      {badge && (
        <span className="absolute top-2 left-2 z-20 px-2 py-1 rounded-full text-xs font-bold uppercase bg-foreground text-background">
          {badge === "cheapest" ? t("Más barato") : t("Más cerca")}
        </span>
      )}
      {isAdded && (
        <div className="absolute -top-2 -right-2 z-20 bg-accent text-accent-foreground rounded-full p-1">
          <Check className="h-4 w-4" />
        </div>
      )}

      {reviewScore > 0 && (
        <div className="absolute top-2.5 right-2.5 z-10 flex items-start p-1.5 bg-background/95 rounded-md shadow-sm">
          <span className="bg-accent text-accent-foreground px-1.5 py-1 rounded font-bold text-sm mr-1.5 leading-none">
            {Number(reviewScore).toFixed(1)}
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-bold text-foreground text-xs whitespace-nowrap">{getRatingText(reviewScore)}</span>
            {reviewCount > 0 && (
              <span className="text-xs font-bold text-muted-foreground">{reviewCount.toLocaleString(locale === "en" ? "en-GB" : "es-ES")} {locale === "en" ? "reviews" : "opiniones"}</span>
            )}
          </div>
        </div>
      )}

      <div className="h-[140px] sm:h-[200px] overflow-hidden rounded-t-lg bg-muted">
        <HotelImage
          src={imageUrl || "/placeholder.svg"}
          alt={`${hotel.hotel_name} - Hotel ${hotel.hotel_stars > 0 ? hotel.hotel_stars + ` ${t("estrellas")}` : ""} ${t("en")} ${hotel.hotel_city || "España"}`}
          priority={priority}
        />
      </div>

      <div className="p-4 pb-2.5">
        {hotel.hotel_stars > 0 && <div className="mb-1 leading-none">{renderStars(hotel.hotel_stars)}</div>}

        <h3 className="text-base sm:text-xl font-bold text-foreground leading-tight mb-1 line-clamp-2 min-h-[2.4em]">
          {hotel.hotel_name}
        </h3>

        {(hotel.hotel_address || hotel.hotel_city) && (
          <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
            {hotel.hotel_address}
            {hotel.hotel_address && hotel.hotel_city && ", "}
            {hotel.hotel_city}
          </p>
        )}

        {distanceText && (
          <p className="text-sm text-foreground mt-1 leading-snug flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              {locale === "en" ? `${distanceText} from the venue` : `a ${distanceText} del recinto`}
              {walkMin && <span className="text-muted-foreground">{locale === "en" ? ` · ${walkMin} min walk` : ` · ${walkMin} min a pie`}</span>}
            </span>
          </p>
        )}
        {eventName && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{eventName}</p>}

        <div className="max-sm:hidden pt-2.5 mt-2.5 border-t border-border leading-relaxed">
          {showFullDescription ? (
            <div className="text-sm text-muted-foreground">
              {rawDescription}
              <button
                onClick={() => setShowFullDescription(false)}
                className="text-primary font-medium text-xs ml-1 hover:underline whitespace-nowrap"
                aria-label={t("ver menos")}
              >
                {t("ver menos")}
              </button>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              <span>{shortDescription}</span>
              {rawDescription.length > 100 && (
                <button
                  onClick={() => setShowFullDescription(true)}
                  className="text-primary font-medium text-xs ml-1 hover:underline whitespace-nowrap"
                  aria-label={t("ver más")}
                >
                  {t("ver más")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fase 3 (Ventas + Contenido): precio de la noche, UN botón principal y "Añadir al plan" como enlace de texto */}
      <div className="bg-muted p-3 sm:p-4">
        {pricePerNight > 0 ? (
          <p className="flex items-baseline justify-between gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-foreground whitespace-nowrap">{formatEur(pricePerNight, locale)}</span>
            <span className="text-xs text-muted-foreground text-right leading-tight">
              {locale === "en" ? "per night, 1 room, taxes included" : "la noche, 1 habitación, impuestos incluidos"}
            </span>
          </p>
        ) : (
          <p className="text-sm font-semibold text-muted-foreground">{locale === "en" ? "Rate not published yet" : "Precio aún no publicado"}</p>
        )}
        {showTicketHint && (
          <span className="text-xs text-accent font-medium block mt-0.5">{t("+ entradas seleccionadas")}</span>
        )}
        {bookUrl && (
          <Button asChild className="mt-2 w-full h-11 font-bold text-sm bg-accent text-accent-foreground hover:bg-accent/90">
            <a
              href={bookUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("click_hotel", { placement: "hotel_card_primary", hotel_name: hotel.hotel_name, hotel_price: pricePerNight })}
            >
              {locale === "en" ? "View hotel" : "Ver hotel"}
            </a>
          </Button>
        )}
        <button
          type="button"
          onClick={handleAddClick}
          disabled={isLoading || isAdded}
          className={`mt-2 w-full text-center text-sm font-semibold underline-offset-2 ${isAdded ? "text-accent-foreground dark:text-accent no-underline cursor-default" : "underline hover:text-accent"} ${bookUrl ? "" : "h-11 rounded bg-accent text-accent-foreground no-underline"}`}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin inline" />
          ) : isAdded ? (
            <><Check className="h-4 w-4 mr-1 inline" />{locale === "en" ? "Added to your plan" : "Añadido al plan"}</>
          ) : (
            locale === "en" ? "Add to plan" : "Añadir al plan"
          )}
        </button>
      </div>
    </div>
  );
};

export default HotelCard;
