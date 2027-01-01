import { Link, useNavigate } from "react-router-dom";
import { memo } from "react";
import { cityLabel } from "@/lib/cityNames";
import { getEventUrl } from "@/lib/eventUtils";
import { getOptimizedUrl } from "@/lib/imagekitUtils";
import { formatEur } from "@/lib/packPricing";
import { useTranslation } from "@/hooks/useTranslation";
import { track } from "@/lib/track";

/**
 * Fila horizontal deslizable para la portada en móvil (fase 2 del rediseño).
 * Cada tarjeta es un enlace real (<a href>) para que Google siga llegando a las fichas.
 * Solo se muestra por debajo de md: en escritorio la portada mantiene su rejilla.
 */

const MONTHS_ES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const MONTHS_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export interface HomeRowEvent {
  id?: string;
  event_id?: string;
  name?: string;
  event_name?: string;
  slug?: string;
  event_slug?: string;
  event_date?: string | null;
  venue_city: string;
  image_standard_url?: string;
  image_large_url?: string;
  event_image_standard?: string;
  event_image_large?: string;
  price_min_incl_fees?: number | null;
  ticket_price_min?: number | null;
  sold_out?: boolean;
  is_festival?: boolean | null;
  event_type?: string | null;
}

export const homeRowDate = (iso: string | null | undefined, locale: "es" | "en", now = new Date()): string | null => {
  if (!iso || iso.startsWith("9999")) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const m = (locale === "en" ? MONTHS_EN : MONTHS_ES)[d.getMonth()];
  const y = d.getFullYear() !== now.getFullYear() ? ` ${String(d.getFullYear()).slice(2)}` : "";
  return `${d.getDate()} ${m}${y}`;
};

const HomeRowCard = memo(({ event, pack, list, position, priority }: {
  event: HomeRowEvent; pack?: number | null; list: string; position: number; priority: boolean;
}) => {
  const { locale } = useTranslation();
  const lang = locale === "en" ? "en" : "es";
  const slug = event.slug || event.event_slug || "";
  const isFestival = event.is_festival === true || event.event_type === "festival";
  const url = getEventUrl(slug, isFestival, lang);
  const name = event.name || event.event_name || "";
  const img = event.image_standard_url || event.event_image_standard || event.image_large_url || event.event_image_large;
  const price = event.price_min_incl_fees ?? event.ticket_price_min ?? 0;
  const date = homeRowDate(event.event_date, lang);
  // packMap ya viene filtrado (≥5 hoteles con precio, regla de Ventas)
  const packPrice = pack && pack > 0 ? pack : null;
  const navigate = useNavigate();

  return (
    <Link
      to={url}
      onClick={() => track("click_home_row", { list, position, slug, has_pack: !!packPrice, has_price: price > 0 })}
      className="snap-start shrink-0 w-[44vw] max-w-[190px] block"
    >
      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-muted">
        {img && (
          <img
            src={getOptimizedUrl(img, { width: 380, quality: 60 })}
            alt={name}
            width={190}
            height={143}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="w-full h-full object-cover"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        )}
        {date && (
          <span className="absolute left-1.5 top-1.5 rounded-md bg-background/95 px-1.5 py-0.5 text-[11px] font-extrabold text-foreground">
            {date}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm font-bold leading-tight line-clamp-2">{name}</p>
      <p className="text-xs text-muted-foreground truncate">{cityLabel(event.venue_city, lang)}</p>
      {event.sold_out ? (
        <p className="text-xs font-semibold text-muted-foreground">{lang === "en" ? "Sold out" : "Agotado"}</p>
      ) : price > 0 ? (
        <p className="text-xs">
          <span className="text-muted-foreground">{lang === "en" ? "from " : "desde "}</span>
          <span className="font-bold">{formatEur(price, lang)}</span>
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{lang === "en" ? "Price soon" : "Precio pronto"}</p>
      )}
      {packPrice && !event.sold_out && (
        <p className="text-[11px] font-semibold text-accent-foreground/90 dark:text-accent">
          <span
            role="link"
            tabIndex={0}
            className="inline-block py-1.5 -my-1.5 pr-2"
            onClick={(e) => {
              // «+ hotel» lleva directo a los hoteles de la ficha
              e.preventDefault();
              e.stopPropagation();
              track("click_home_row", { list, position, slug, has_pack: true, has_price: price > 0, target: "hotel" });
              navigate(`${url}#hotels-section`);
            }}
          >
            + hotel {formatEur(packPrice, lang)}{lang === "en" ? " pp" : "/pers."}
          </span>
        </p>
      )}
    </Link>
  );
});
HomeRowCard.displayName = "HomeRowCard";

interface HomeRowProps {
  events: HomeRowEvent[];
  list: string;
  packMap?: Map<string, number>;
  priority?: boolean;
  loading?: boolean;
}

const HomeRow = ({ events, list, packMap, priority = false, loading = false }: HomeRowProps) => {
  if (loading) {
    return (
      <div className="md:hidden flex gap-3 overflow-hidden -mx-4 px-4" aria-hidden="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="shrink-0 w-[44vw] max-w-[190px]">
            <div className="aspect-[4/3] rounded-xl bg-muted animate-pulse" />
            <div className="mt-2 h-4 w-3/4 rounded bg-muted animate-pulse" />
            <div className="mt-1 h-3 w-1/2 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="md:hidden flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 scrollbar-hide -mx-4 px-4 pb-1">
      {events.map((e, i) => {
        const id = e.id || e.event_id || "";
        return (
          <HomeRowCard
            key={id || i}
            event={e}
            pack={packMap?.get(id) ?? null}
            list={list}
            position={i + 1}
            priority={priority && i < 2}
          />
        );
      })}
    </div>
  );
};

export default HomeRow;
