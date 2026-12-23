import { cityLabel } from "@/lib/cityNames";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Star, Ticket, ExternalLink } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SEOHead } from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "@/hooks/useTranslation";
import { track } from "@/lib/track";
import { nuiteeHotelUrl } from "@/lib/hotelDeeplink";
import { formatEur } from "@/lib/packPricing";
import {
  type ExtEvent,
  type ExtEventContent,
  type ExtEventHotel,
  type ExtLang,
  extEventPath,
  pick,
  pickFaq,
  paragraphs,
  dateRange,
  saleHost,
  hotelNightPrice,
  extEventJsonLd,
  sortByDistance,
} from "@/lib/extEvents";
import NotFound from "./NotFound";

const TXT = {
  es: {
    home: "Inicio",
    festivals: "Festivales",
    concerts: "Conciertos",
    tickets: "Entradas",
    notSold: "Las entradas de este evento no se venden en feelomove+. Cómpralas en la web de quien organiza la venta y reserva aquí tu hotel.",
    buy: "Comprar entradas",
    salesAt: "Venta en",
    hotels: "Hoteles cerca",
    hotelsHint: "Del más cercano al más lejano. Precio por noche en habitación doble, si ya está publicado.",
    noPrice: "Precio aún no publicado",
    perNight: "por noche · hab. doble",
    km: "km del recinto",
    reviews: "opiniones",
    seeHotel: "Ver hotel",
    howToGet: "Cómo llegar",
    whereToStay: "Dónde dormir",
    faq: "Preguntas frecuentes",
    lineup: "Cartel",
    loading: "Cargando…",
  },
  en: {
    home: "Home",
    festivals: "Festivals",
    concerts: "Concerts",
    tickets: "Tickets",
    notSold: "Tickets for this event are not sold on feelomove+. Buy them from the ticket seller's website and book your hotel here.",
    buy: "Buy tickets",
    salesAt: "Sold at",
    hotels: "Hotels nearby",
    hotelsHint: "Closest first. Price per night for a double room, where already published.",
    noPrice: "Price not published yet",
    perNight: "per night · double room",
    km: "km from the venue",
    reviews: "reviews",
    seeHotel: "See hotel",
    howToGet: "Getting there",
    whereToStay: "Where to stay",
    faq: "FAQ",
    lineup: "Line-up",
    loading: "Loading…",
  },
};

// mv_*/tablas nuevas aún no están en los tipos generados de Supabase
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

async function fetchExtEvent(slug: string) {
  const { data: ev, error } = await db.from("ext_events").select("*").eq("slug", slug).eq("publicado", true).maybeSingle();
  if (error) throw error;
  if (!ev) return null;
  const [{ data: content }, { data: hotels }] = await Promise.all([
    db.from("ext_event_content").select("*").eq("slug", slug).maybeSingle(),
    db.from("ext_event_hotels").select("*").eq("ext_event_id", ev.id).order("orden", { ascending: true }).limit(15),
  ]);
  return { ev: ev as ExtEvent, content: (content || null) as ExtEventContent | null, hotels: (hotels || []) as ExtEventHotel[] };
}

const Section = ({ title, text }: { title: string; text: string }) =>
  text ? (
    <section className="mb-8">
      <h2 className="text-xl font-black mb-3">{title}</h2>
      {paragraphs(text).map((p, i) => (
        <p key={i} className="text-muted-foreground leading-relaxed mb-3">{p}</p>
      ))}
    </section>
  ) : null;

const DondeDormir = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const { locale } = useTranslation();
  const lang: ExtLang = locale === "en" ? "en" : "es";
  const t = TXT[lang];

  const { data, isLoading } = useQuery({
    queryKey: ["ext-event", slug],
    queryFn: () => fetchExtEvent(slug),
    staleTime: 10 * 60 * 1000,
    enabled: !!slug,
  });

  if (!isLoading && !data) return <NotFound />;

  const ev = data?.ev;
  const c = data?.content;
  const hotels = sortByDistance(data?.hotels || []);
  const title = pick(c, "seo_title", lang) || ev?.nombre || "";
  const description = pick(c, "meta_description", lang);
  const when = ev ? dateRange(ev.fecha_inicio, ev.fecha_fin, lang) : "";
  const host = saleHost(ev?.enlace_venta);
  const faq = pickFaq(c, lang);
  const isFestival = ev?.tipo === "festival";
  const sectionPath = lang === "en" ? (isFestival ? "/en/festivals" : "/en/tickets") : isFestival ? "/festivales" : "/conciertos";

  return (
    <>
      {ev && (
        <SEOHead
          title={title}
          description={description}
          canonical={`https://feelomove.com${extEventPath(ev.slug, lang)}`}
          jsonLd={extEventJsonLd(ev, c, lang)}
          ogImage={hotels[0]?.main_photo || undefined}
        />
      )}
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="container mx-auto px-4 py-8 mt-16 max-w-3xl">
          <nav aria-label="breadcrumb" className="text-sm text-muted-foreground mb-4">
            <Link to={lang === "en" ? "/en" : "/"} className="hover:underline">{t.home}</Link>
            {" › "}
            <Link to={sectionPath} className="hover:underline">{isFestival ? t.festivals : t.concerts}</Link>
          </nav>

          {!ev ? (
            <p className="text-muted-foreground">{t.loading}</p>
          ) : (
            <>
              <h1 className="text-3xl sm:text-4xl font-black leading-tight mb-2">{title}</h1>
              <p className="flex items-start gap-1.5 text-muted-foreground mb-6">
                <MapPin className="h-4 w-4 mt-1 shrink-0" aria-hidden />
                <span>
                  {when}
                  {ev.recinto ? ` · ${ev.recinto}` : ""} · {cityLabel(ev.ciudad, lang)}
                </span>
              </p>

              {ev.enlace_venta && (
                <section className="rounded-2xl border-2 border-border p-4 mb-8" aria-label={t.tickets}>
                  <p className="text-sm text-muted-foreground mb-3">{t.notSold}</p>
                  <a
                    href={ev.enlace_venta}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    onClick={() => track("click_external_ticket", { placement: "donde_dormir", ext_event: ev.slug, host })}
                    className="h-12 w-full rounded-full bg-foreground text-background flex items-center justify-center gap-2 font-bold"
                  >
                    <Ticket className="h-4 w-4" aria-hidden />
                    {t.buy}
                    <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                  {host && <p className="text-xs text-muted-foreground text-center mt-2">{t.salesAt} {host}</p>}
                </section>
              )}

              {paragraphs(pick(c, "intro", lang)).map((p, i) => (
                <p key={i} className="leading-relaxed mb-4">{p}</p>
              ))}

              {hotels.length > 0 && (
                <section id="hotels-section" className="mb-8 mt-6">
                  <h2 className="text-xl font-black mb-1">{t.hotels}</h2>
                  <p className="text-sm text-muted-foreground mb-4">{t.hotelsHint}</p>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {hotels.map((h) => {
                      const price = hotelNightPrice(h);
                      const url = nuiteeHotelUrl({ hotelId: h.hotel_id, checkin: h.checkin, checkout: h.checkout, locale: lang });
                      const stars = Math.round(Number(h.stars) || 0);
                      return (
                        <li key={h.hotel_id} className="rounded-2xl border border-border overflow-hidden flex sm:flex-col">
                          {h.main_photo && (
                            <img
                              src={h.main_photo}
                              alt={h.name}
                              loading="lazy"
                              width={400}
                              height={225}
                              className="w-28 shrink-0 self-stretch object-cover bg-muted sm:w-full sm:aspect-video"
                            />
                          )}
                          <div className="p-3 flex flex-col gap-1 flex-1 min-w-0">
                            {stars > 0 && (
                              <span className="flex" aria-label={`${stars}★`}>
                                {Array.from({ length: stars }).map((_, i) => (
                                  <Star key={i} className="h-3.5 w-3.5 fill-current" aria-hidden />
                                ))}
                              </span>
                            )}
                            <h3 className="font-bold leading-snug">{h.name}</h3>
                            <p className="text-xs text-muted-foreground">
                              {h.city ? `${h.city} · ` : ""}
                              {h.distance_km != null ? `${Number(h.distance_km).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { maximumFractionDigits: 1 })} ${t.km}` : ""}
                            </p>
                            {h.rating != null && (
                              <p className="text-xs">
                                <strong>{Number(h.rating).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { maximumFractionDigits: 1 })}</strong>
                                /10{h.review_count ? ` · ${h.review_count.toLocaleString(lang === "en" ? "en-GB" : "es-ES")} ${t.reviews}` : ""}
                              </p>
                            )}
                            <div className="mt-auto pt-2 flex items-end justify-between gap-2">
                              {price ? (
                                <span>
                                  <span className="text-lg font-black">{formatEur(price, lang)}</span>
                                  <span className="block text-xs text-muted-foreground">{t.perNight}</span>
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">{t.noPrice}</span>
                              )}
                              {url && (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => track("click_hotel", { placement: "donde_dormir", ext_event: ev.slug, hotel_name: h.name, hotel_price: price })}
                                  className="h-10 px-4 rounded-full bg-foreground text-background flex items-center text-sm font-bold shrink-0 whitespace-nowrap"
                                >
                                  {t.seeHotel}
                                </a>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              <Section title={t.whereToStay} text={pick(c, "donde_dormir", lang)} />
              <Section title={t.howToGet} text={pick(c, "como_llegar", lang)} />

              {!ev.artista && (ev.cartel || []).length > 0 && (
                <section className="mb-8">
                  <h2 className="text-xl font-black mb-3">{t.lineup}</h2>
                  <p className="text-muted-foreground">{(ev.cartel || []).join(" · ")}</p>
                </section>
              )}

              {lang === "en" && ev.tipo === "festival" && (
                <p className="mb-8">
                  <Link to="/en/festivals-in-spain-2027" className="font-bold underline">All music festivals in Spain 2027 →</Link>
                </p>
              )}

              {faq.length > 0 && (
                <section className="mb-8">
                  <h2 className="text-xl font-black mb-3">{t.faq}</h2>
                  {faq.map((f, i) => (
                    <details key={i} className="border-b border-border py-3">
                      <summary className="font-bold cursor-pointer">{f.q}</summary>
                      <p className="text-muted-foreground mt-2">{f.a}</p>
                    </details>
                  ))}
                </section>
              )}
            </>
          )}
        </main>
        <Footer />
      </div>
    </>
  );
};

export default DondeDormir;
