import { useState } from "react";
import { packSummary, formatEur, perPersonPrice } from "@/lib/packPricing";
import { ShoppingCart, ChevronUp, ChevronDown, Trash2, Check, Building2, Ticket, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/CartContext";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";
import { track } from "@/lib/track";

interface MobileCartBarProps {
  eventId?: string;
  eventUrl?: string;
  hotelUrl?: string;
  eventName?: string;
  canBuy?: boolean;
  minPrice?: number;
  /** Cheapest room (double, 1 night) near the venue: shows "ticket + hotel from X per person" */
  minRoom?: number | null;
  /** Cheapest ticket including fees (the pack price uses it, not the face value) */
  minTicketWithFees?: number;
}

/** Cheapest pack per person for the bar: (2 tickets + room) / 2, Alex's rule. Null without both prices. */
export const barPackFrom = (minTicket?: number | null, minRoom?: number | null): number | null => {
  const t = Number(minTicket);
  const r = Number(minRoom);
  if (!(t > 0) || !(r > 0) || !Number.isFinite(t) || !Number.isFinite(r)) return null;
  return perPersonPrice(t, r);
};

const MobileCartBar = ({ eventId, eventUrl, hotelUrl, eventName, canBuy, minPrice, minRoom, minTicketWithFees }: MobileCartBarProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { t, locale } = useTranslation();
  const eur = (n: number) => formatEur(n, locale);
  const { cart, removeTicket, removeHotel, getTotalTickets } = useCart();

  // Only show cart if it belongs to the current event
  const isCurrentEventCart = cart && eventId && cart.event_id === eventId;
  
  const totalTickets = getTotalTickets();
  // Cálculo único del pack (igual que en la ficha y en Entrada + hotel)
  const pack = packSummary(cart?.tickets || [], cart?.hotel?.total_price || 0);
  const totalPrice = pack.total;
  const hasHotel = !!cart?.hotel;
  const hasTickets = totalTickets > 0;
  const hasItems = hasTickets || hasHotel;
  const pricePerPerson = pack.perPerson;

  const scrollToHotels = () => {
    track("view_hotels", { placement: "sticky_mobile", event_id: eventId });
    track("click_sticky_mobile", { action: "hotels", event_id: eventId, can_buy: !!canBuy, pack_price: !!barPackFrom(minTicketWithFees, minRoom) });
    document.getElementById("hotels-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Sin carrito: barra fija (solo móvil/tablet, < lg) con dos salidas: entradas y hotel.
  // En portátiles (lg+) no se muestra: tapaba los botones "+" de las entradas.
  if (!isCurrentEventCart || !hasItems) {
    const showTickets = !!(canBuy && eventUrl);
    const packFrom = barPackFrom(minTicketWithFees, minRoom);
    return (
      <>
      <div aria-hidden="true" className="h-28 lg:hidden" />
      <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden">
        <div className="bg-foreground text-background border-t-2 border-accent shadow-2xl rounded-t-2xl px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 min-w-0">
            <p className="text-sm opacity-80 line-clamp-1 min-w-0">{eventName}</p>
            {showTickets && packFrom ? (
              <p className="text-sm shrink-0 text-right leading-tight">
                <span className="block text-xs opacity-80">{locale === "en" ? "Ticket + hotel from" : "Entrada + hotel desde"}</span>
                <span className="font-bold text-lg text-accent">{eur(packFrom)}</span>
                <span className="text-xs opacity-80">{locale === "en" ? "/person" : "/pers."}</span>
              </p>
            ) : showTickets && minPrice && minPrice > 0 ? (
              <p className="text-sm shrink-0">
                {t('Desde')} <span className="font-bold text-lg text-accent">{eur(minPrice)}</span>
              </p>
            ) : null}
          </div>
          <div className={cn("grid gap-2", showTickets ? "grid-cols-2" : "grid-cols-1")}>
            {showTickets && (
              <Button asChild className="h-12 bg-accent text-accent-foreground hover:bg-accent/90 font-bold text-base">
                <a
                  href={eventUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    track("click_ticket", { placement: "sticky_mobile", event_id: eventId });
                    // Own event so the fixed bar can be measured apart from the other ticket buttons
                    track("click_sticky_mobile", { action: "tickets", event_id: eventId, pack_price: !!packFrom });
                  }}
                >
                  <Ticket className="h-5 w-5 mr-1" />
                  {t('Entradas')}
                </a>
              </Button>
            )}
            <Button
              type="button"
              onClick={scrollToHotels}
              variant="outline"
              className="h-12 border-2 border-background bg-transparent text-background hover:bg-background hover:text-foreground font-bold text-base"
            >
              <Building2 className="h-5 w-5 mr-1" />
              {t('Ver hoteles')}
            </Button>
          </div>
        </div>
      </div>
      </>
    );
  }

  return (
    <>
      {/* Hueco extra para la fila de botones de la cesta plegada */}
      <div aria-hidden="true" className="h-16 xl:hidden" />
      {/* Overlay when expanded */}
      {isExpanded && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 xl:hidden"
          onClick={() => setIsExpanded(false)}
        />
      )}

      {/* Mobile Cart Bar */}
      <div className={cn(
        "fixed bottom-0 left-0 right-0 z-50 xl:hidden transition-all duration-300 ease-in-out",
        isExpanded ? "h-auto max-h-[80vh]" : "h-auto"
      )}>
        <div className="bg-card border-t-2 border-accent shadow-2xl rounded-t-2xl overflow-hidden">
          {/* Collapsed Bar */}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="w-full px-4 py-3 flex items-center justify-between bg-foreground text-background"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {(hasTickets || hasHotel) && (
                  <span className="absolute -top-2 -right-2 bg-accent text-accent-foreground text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                    {hasTickets ? totalTickets : (hasHotel ? 1 : 0)}
                  </span>
                )}
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "flex items-center gap-1 text-xs px-1.5 py-0.5 rounded",
                    hasTickets ? "bg-accent/20 text-accent" : "bg-white/10 text-white/60"
                  )}>
                    <Ticket className="h-3 w-3" />
                    {hasTickets ? <Check className="h-3 w-3" /> : <span className="text-xs">?</span>}
                  </div>
                  <div className={cn(
                    "flex items-center gap-1 text-xs px-1.5 py-0.5 rounded",
                    hasHotel ? "bg-accent/20 text-accent" : "bg-white/10 text-white/60"
                  )}>
                    <Building2 className="h-3 w-3" />
                    {hasHotel ? <Check className="h-3 w-3" /> : <span className="text-xs">?</span>}
                  </div>
                </div>
                <p className="font-bold text-sm mt-1 line-clamp-1">{eventName}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-lg font-black text-accent">{eur(totalPrice)}</p>
                <p className="text-xs opacity-80">{eur(pricePerPerson)}/{t('persona')}</p>
              </div>
              {isExpanded ? (
                <ChevronDown className="h-5 w-5" />
              ) : (
                <ChevronUp className="h-5 w-5" />
              )}
            </div>
          </button>

          {/* Botones de compra visibles sin desplegar la cesta */}
          {!isExpanded && (
            <div className="bg-foreground px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-1 grid gap-2 grid-cols-2">
              {hasTickets && eventUrl ? (
                <Button asChild className="h-12 bg-accent text-accent-foreground hover:bg-accent/90 font-bold text-[13px] px-2 whitespace-nowrap">
                  <a href={eventUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("click_ticket", { placement: "mobile_cart_collapsed", event_id: eventId })}>
                    <Ticket className="h-4 w-4 mr-1 shrink-0 hidden min-[400px]:inline" />
                    {t('Reservar Entradas')}
                  </a>
                </Button>
              ) : (
                <Button type="button" onClick={() => document.getElementById("tickets-section")?.scrollIntoView({ behavior: "smooth", block: "start" })} variant="outline" className="h-12 border-2 border-background bg-transparent text-background hover:bg-background hover:text-foreground font-bold text-[13px] px-2 whitespace-nowrap">
                  <Ticket className="h-4 w-4 mr-1 shrink-0 hidden min-[400px]:inline" />
                  {t('Añadir entradas')}
                </Button>
              )}
              {hasHotel && hotelUrl ? (
                <Button asChild className={cn("h-12 font-bold text-[13px] px-2 whitespace-nowrap", hasTickets ? "border-2 border-accent bg-transparent text-accent hover:bg-accent hover:text-accent-foreground" : "bg-accent text-accent-foreground hover:bg-accent/90")}>
                  <a href={hotelUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("click_hotel", { placement: "mobile_cart_collapsed", event_id: eventId, hotel_name: cart.hotel?.hotel_name, hotel_price: cart.hotel?.total_price })}>
                    <Building2 className="h-4 w-4 mr-1 shrink-0 hidden min-[400px]:inline" />
                    {t('Reservar Hotel')}
                  </a>
                </Button>
              ) : (
                <Button type="button" onClick={scrollToHotels} variant="outline" className="h-12 border-2 border-background bg-transparent text-background hover:bg-background hover:text-foreground font-bold text-[13px] px-2 whitespace-nowrap">
                  <Building2 className="h-4 w-4 mr-1 shrink-0 hidden min-[400px]:inline" />
                  {t('Añadir hotel')}
                </Button>
              )}
            </div>
          )}

          {/* Expanded Content */}
          {isExpanded && (
            <div className="max-h-[60vh] overflow-y-auto bg-card">
              <div className="p-4 space-y-3">

                {hasHotel && (
                  <div className="bg-accent/10 border border-accent/30 rounded-lg p-3 flex items-center gap-2">
                    <Check className="h-4 w-4 text-accent" />
                    <p className="text-xs text-foreground font-medium">
                      {t('¡Pack completo! Entradas + Hotel')}
                    </p>
                  </div>
                )}

                {/* Tickets */}
                {cart.tickets.map((ticket, idx) => (
                  <div key={idx} className="bg-muted/50 rounded-lg p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 pr-2">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Ticket className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs uppercase text-muted-foreground font-medium">{t('Entrada')}</span>
                        </div>
                        <h3 className="font-bold text-sm uppercase line-clamp-2">{ticket.description || ticket.type}</h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {ticket.quantity} x {eur(ticket.price + ticket.fees)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="font-bold text-sm">
                          {eur((ticket.price + ticket.fees) * ticket.quantity)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-11 w-11"
                          onClick={() => removeTicket(ticket.type)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Hotel */}
                {cart.hotel && (
                  <div className="bg-muted/50 rounded-lg p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Building2 className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs uppercase text-muted-foreground font-medium">Hotel</span>
                        </div>
                        <h3 className="font-bold text-sm">{cart.hotel.hotel_name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {cart.hotel.nights} {t('noches')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">
                          {eur(cart.hotel.total_price)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-11 w-11"
                          onClick={removeHotel}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Summary */}
                <div className="pt-3 border-t space-y-2">
                  {hasTickets && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t('Por persona')}{hasHotel ? ` (${t('entradas + habitación')} ÷ ${totalTickets})` : ''}</span>
                      <span className="font-bold text-foreground">{eur(pricePerPerson)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">
                      {t('Total')}{hasTickets ? ` (${totalTickets} ${totalTickets === 1 ? t('entrada') : t('entradas')}${hasHotel ? ` + ${t('hotel')}` : ''})` : ''}
                    </span>
                    <span className="font-black text-accent text-lg">{eur(totalPrice)}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2">
                  {hasTickets && (
                    <Button
                      className="w-full h-12 text-sm font-bold bg-accent text-accent-foreground hover:bg-accent/90"
                      asChild
                    >
                      <a href={eventUrl || "#"} target="_blank" rel="noopener noreferrer" onClick={() => track("click_ticket", { placement: "mobile_cart", event_id: eventId })}>
                        {cart.hotel ? '1 · ' : ''}{t('Reservar Entradas')}
                      </a>
                    </Button>
                  )}
                  {hasTickets && !cart.hotel && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full h-12 text-sm font-bold border-2"
                      onClick={() => { setIsExpanded(false); scrollToHotels(); }}
                    >
                      <Building2 className="h-4 w-4 mr-1" />
                      {t('Añadir hotel')}
                    </Button>
                  )}
                  {cart.hotel && hotelUrl && (
                    <Button
                      variant={hasTickets ? "outline" : "default"}
                      className={cn(
                        "w-full h-12 text-sm font-bold",
                        hasTickets ? "border-2" : "bg-accent text-accent-foreground hover:bg-accent/90"
                      )}
                      asChild
                    >
                      <a href={hotelUrl} target="_blank" rel="noopener noreferrer" onClick={() => track("click_hotel", { placement: "mobile_cart", event_id: eventId, hotel_name: cart.hotel?.hotel_name, hotel_price: cart.hotel?.total_price })}>
                        {hasTickets ? '2 · ' : ''}{t('Reservar Hotel')}
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default MobileCartBar;
