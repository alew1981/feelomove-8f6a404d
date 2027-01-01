import { Link, useNavigate } from "react-router-dom";
import { cityLabel } from "@/lib/cityNames";
import { memo, useCallback } from "react";
import { getEventUrl } from "@/lib/eventUtils";
import { usePrefetchEvent } from "@/hooks/useEventData";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";
import { getOptimizedUrl } from "@/lib/imagekitUtils";
import { formatEur } from "@/lib/packPricing";
import { track } from "@/lib/track";

// Inline SVG icons (eliminate lucide-react for mobile perf)
const IconClock = () => (
  <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);

// Native date formatting (eliminate date-fns for mobile perf)
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_SHORT_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const parseDate = (dateStr: string | null | undefined): Date | null => {
  if (!dateStr || dateStr.startsWith('9999')) return null;
  try { return new Date(dateStr); } catch { return null; }
};

const formatDay = (d: Date) => String(d.getDate());
const formatYear = (d: Date) => String(d.getFullYear());
const isFutureDate = (d: Date) => d.getTime() > Date.now();
const isPastDate = (d: Date) => d.getTime() < Date.now();

interface EventListCardProps {
  event: {
    id?: string;
    event_id?: string;
    name?: string;
    event_name?: string;
    slug?: string;
    event_slug?: string;
    event_date?: string | null;
    venue_city: string;
    venue_name?: string;
    image_standard_url?: string;
    image_large_url?: string;
    event_image_large?: string;
    event_image_standard?: string;
    artist_name?: string;
    primary_attraction_name?: string;
    price_min_incl_fees?: number | null;
    ticket_price_min?: number | null;
    sold_out?: boolean;
    seats_available?: boolean;
    is_festival?: boolean | null;
    event_type?: string | null;
    on_sale_date?: string | null;
    // Festival-specific
    attraction_names?: string[];
    festival_lineup_artists?: string[];
  };
  priority?: boolean;
  forceConcierto?: boolean;
  /** Ticket + hotel per person (2 tickets with fees + room) / 2, from usePackMap */
  pack?: number | null;
  /** GA4 click_list_card: which list and the row position */
  list?: string;
  position?: number;
}

/**
 * Mobile list row (redesign phase 1, 24/12): thumbnail with the date, name, place,
 * "desde X" and "+ hotel X/pers." when there are enough hotels. The whole row is a real <a href>.
 * Thumbnail: fixed 64x64 (no layout shift), lazy below the first screen.
 */
const EventListCard = memo(({ event, priority = false, forceConcierto = false, pack, list, position }: EventListCardProps) => {
  // Normalize field names
  const eventName = event.name || event.event_name || '';
  const eventSlug = event.slug || event.event_slug;
  const artistName = event.artist_name || event.primary_attraction_name || '';

  // Parse date with native JS (no date-fns)
  const eventDate = parseDate(event.event_date);
  const { locale } = useTranslation();
  const en = locale === 'en';
  const dayNumber = eventDate ? formatDay(eventDate) : '';
  const monthName = eventDate ? (en ? MONTHS_SHORT_EN : MONTHS_SHORT)[eventDate.getMonth()].toUpperCase() : '';
  const yearShort = eventDate && eventDate.getFullYear() !== new Date().getFullYear() ? ` ${formatYear(eventDate).slice(2)}` : '';

  // Status checks
  const isSoldOut = event.sold_out === true || event.seats_available === false;
  const onSaleDate = parseDate(event.on_sale_date);
  const isNotYetOnSale = onSaleDate && isFutureDate(onSaleDate);
  const isEventPast = eventDate && isPastDate(eventDate);

  // Determine route
  const isFestival = forceConcierto ? false : (event.is_festival === true || event.event_type === 'festival');
  const eventUrl = getEventUrl(eventSlug || '', isFestival, locale);

  // Display name - for concerts show artist, for festivals show event name
  const displayName = isFestival ? eventName : (artistName || eventName);

  // Extra info for festivals
  const artistCount = event.attraction_names?.length || event.festival_lineup_artists?.length || 0;
  const festivalExtraInfo = isFestival && artistCount > 1 ? (en ? `${artistCount} artists` : `${artistCount} artistas`) : '';

  const price = Number(event.price_min_incl_fees ?? event.ticket_price_min ?? 0);
  const rawImage = event.image_standard_url || event.event_image_standard || event.image_large_url || event.event_image_large;
  const thumb = rawImage ? getOptimizedUrl(rawImage, { width: 128, quality: 60 }) : null;

  // Prefetch on interaction
  const prefetchEvent = usePrefetchEvent();
  const handleInteraction = useCallback(() => {
    if (eventSlug) prefetchEvent(eventSlug, isFestival);
  }, [eventSlug, isFestival, prefetchEvent]);

  const onClick = useCallback(() => {
    track("click_list_card", { list: list || "list", position, has_pack: !!pack, has_price: price > 0, slug: eventSlug });
  }, [list, position, pack, price, eventSlug]);

  // «+ hotel» lleva directo a los hoteles de la ficha (mismo aspecto; solo cambia el destino)
  const navigate = useNavigate();
  const onHotelClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    track("click_list_card", { list: list || "list", position, has_pack: true, has_price: price > 0, slug: eventSlug, target: "hotel" });
    navigate(`${eventUrl}#hotels-section`);
  }, [list, position, price, eventSlug, eventUrl, navigate]);

  return (
    <Link
      to={eventUrl}
      className="block touch-manipulation active:bg-accent/10"
      onMouseEnter={handleInteraction}
      onTouchStart={handleInteraction}
      onClick={onClick}
    >
      <div
        className={cn(
          "flex items-center gap-3 px-3 h-[88px] border-b border-border/40",
          (isSoldOut || isEventPast) && "opacity-60"
        )}
      >
        {/* Thumbnail with the date on it */}
        <div className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-foreground">
          {thumb && (
            <img
              src={thumb}
              alt=""
              width={64}
              height={64}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="w-full h-full object-cover"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          )}
          <span className="absolute inset-x-0 bottom-0 bg-foreground/85 text-background text-xs font-black text-center leading-5 whitespace-nowrap">
            {eventDate ? `${dayNumber} ${monthName}${yearShort}` : en ? 'TBC' : 'Sin fecha'}
          </span>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-foreground truncate leading-tight">{displayName}</h3>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {cityLabel(event.venue_city, locale)}{event.venue_name && ` · ${event.venue_name}`}
          </p>
          {isNotYetOnSale ? (
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600 mt-1">
              <IconClock />{en ? 'Soon' : 'Pronto'}
            </span>
          ) : isSoldOut && !isEventPast ? (
            <span className="text-xs font-semibold text-muted-foreground mt-1 block truncate">{en ? 'Sold out · see other dates' : 'Agotado · ver otras fechas'}</span>
          ) : isEventPast ? (
            <span className="text-xs font-bold text-muted-foreground uppercase mt-1">{en ? 'Past' : 'Pasado'}</span>
          ) : festivalExtraInfo ? (
            <span className="text-xs text-muted-foreground mt-1">{festivalExtraInfo}</span>
          ) : null}
        </div>

        {/* Price */}
        {!isSoldOut && !isEventPast && (
          <div className="flex-shrink-0 text-right max-w-[38%]">
            {price > 0 ? (
              <>
                <p className="text-xs text-muted-foreground leading-tight">{en ? 'from' : 'desde'}</p>
                <p className="text-base font-black text-foreground leading-tight">{formatEur(price, locale)}</p>
                {pack ? (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 leading-tight mt-0.5 whitespace-nowrap">
                    <span role="link" tabIndex={0} onClick={onHotelClick} onKeyDown={(e) => { if (e.key === "Enter") onHotelClick(e as unknown as React.MouseEvent); }} className="inline-block py-1.5 -my-1.5 pl-2 -ml-2">
                      + hotel {formatEur(pack, locale)}{en ? ' pp' : '/pers.'}
                    </span>
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">{en ? 'Price soon' : 'Precio pronto'}</p>
            )}
          </div>
        )}
      </div>
    </Link>
  );
});

EventListCard.displayName = "EventListCard";

export default EventListCard;

/** Skeleton - matches compact 88px height */
export const EventListCardSkeleton = memo(() => (
  <div className="flex items-center gap-3 px-3 h-[88px] border-b border-border/40">
    <div className="w-16 h-16 rounded-lg flex-shrink-0 bg-muted animate-pulse" />
    <div className="flex-1 flex flex-col gap-2">
      <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
      <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
    </div>
    <div className="w-14 h-8 rounded flex-shrink-0 bg-muted animate-pulse" />
  </div>
));

EventListCardSkeleton.displayName = "EventListCardSkeleton";
