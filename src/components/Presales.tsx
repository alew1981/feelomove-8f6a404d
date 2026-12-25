import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarClock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/track";
import { formatEur } from "@/lib/packPricing";
import { COMPLIANCE } from "@/config/compliance";
import { type PresaleGroup, type PresaleLang, type PresaleRow, groupPresales, saleLabel, stopsText, eventHref, PRESALES_PATH } from "@/lib/presales";

/** Radar de preventas: tarjeta, datos y bloque de portada (la página completa es pages/Preventas) */
export const PRESALES_TXT = {
  es: {
    title: "Salen a la venta",
    seoTitle: "Conciertos que salen a la venta esta semana – Fechas de preventa",
    desc: "Las entradas de conciertos que salen a la venta en los próximos días en España y Europa: día y hora de la venta, fechas y precio desde.",
    intro: "Las entradas de estos conciertos salen a la venta en los próximos 14 días. Las más buscadas se agotan en horas: apúntate el día y la hora, y reserva hotel cerca cuando las tengas.",
    spain: "En España",
    europe: "En Europa",
    from: "desde",
    alert: "Avísame",
    alertHint: "Apúntate a la newsletter y te avisamos de las próximas ventas.",
    see: "Ver fechas",
    empty: "Ahora mismo no hay ventas anunciadas para los próximos días.",
    seeAll: "Ver todas",
    homeSub: "Conciertos en España cuyas entradas salen estos días",
  },
  en: {
    title: "On sale soon",
    seoTitle: "Concerts going on sale this week – Presale dates",
    desc: "Concert tickets going on sale in the next few days in Spain and Europe: sale day and time, show dates and prices from.",
    intro: "Tickets for these concerts go on sale in the next 14 days. The most wanted ones sell out in hours: save the day and time, and book a hotel nearby once you have them.",
    spain: "In Spain",
    europe: "In Europe",
    from: "from",
    alert: "Notify me",
    alertHint: "Join the newsletter and we'll tell you about upcoming sales.",
    see: "See dates",
    empty: "No ticket sales announced for the next few days right now.",
    seeAll: "See all",
    homeSub: "Concerts in Spain with tickets going on sale soon",
  },
};

// La vista aún no está en los tipos generados de Supabase
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export function usePresales() {
  return useQuery({
    queryKey: ["radar-preventas"],
    queryFn: async () => {
      const { data, error } = await db.from("v_radar_preventas").select("*").order("sale_a_la_venta", { ascending: true }).limit(300);
      if (error) throw error;
      return (data || []) as PresaleRow[];
    },
    staleTime: 15 * 60 * 1000,
  });
}

/** "Avísame" lleva a la newsletter: solo se enseña cuando la newsletter está activa (ver config/compliance) */
export function newsletterHref(lang: PresaleLang) {
  return `${lang === "en" ? "/en/newsletter" : "/newsletter"}?origen=preventas`;
}

export const PresaleCard = ({ g, lang, placement }: { g: PresaleGroup; lang: PresaleLang; placement: string }) => {
  const t = PRESALES_TXT[lang];
  const sale = saleLabel(g.saleAt, lang);
  const href = eventHref(g.stops[0]?.slug ?? null, lang);
  return (
    <li className="rounded-2xl border border-border overflow-hidden flex">
      {g.image ? (
        <img src={g.image} alt={g.artist} loading="lazy" width={112} height={112} className="w-28 shrink-0 self-stretch object-cover bg-muted" />
      ) : (
        <div className="w-28 shrink-0 bg-muted" aria-hidden />
      )}
      <div className="p-3 flex flex-col gap-1 flex-1 min-w-0">
        <p className={`text-xs font-bold flex items-center gap-1 ${sale.onSale ? "text-muted-foreground" : "text-foreground"}`}>
          <CalendarClock className="h-3.5 w-3.5" aria-hidden />
          {sale.label}
        </p>
        <h3 className="font-bold leading-snug">
          {href ? (
            <Link to={href} className="hover:underline" onClick={() => track("click_presale", { placement, artist: g.artist })}>
              {g.artist}
            </Link>
          ) : (
            g.artist
          )}
        </h3>
        <p className="text-xs text-muted-foreground">{stopsText(g.stops, lang)}</p>
        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
          <span className="text-sm">{g.minPrice ? <>{t.from} <strong>{formatEur(g.minPrice, lang)}</strong></> : null}</span>
          {COMPLIANCE.newsletterEnabled && <Link
            to={newsletterHref(lang)}
            onClick={() => track("click_presale_alert", { placement, artist: g.artist })}
            className="h-9 px-3 rounded-full border border-foreground text-foreground flex items-center gap-1 text-sm font-bold shrink-0"
          >
            <Bell className="h-4 w-4" aria-hidden />
            {t.alert}
          </Link>}
          {!COMPLIANCE.newsletterEnabled && href && (
            <Link
              to={href}
              onClick={() => track("click_presale", { placement: `${placement}_button`, artist: g.artist })}
              className="h-9 px-3 rounded-full bg-foreground text-background flex items-center text-sm font-bold shrink-0"
            >
              {t.see}
            </Link>
          )}
        </div>
      </div>
    </li>
  );
};


/** Portada: las próximas ventas en España (máx. 4) y enlace a la página completa */
export const PresalesStrip = ({ lang }: { lang: PresaleLang }) => {
  const t = PRESALES_TXT[lang];
  const { data } = usePresales();
  const list = groupPresales(data || [], { spain: true, limit: 4 });
  if (!list.length) return null;
  return (
    <section aria-labelledby="presales-heading">
      <div className="flex items-end justify-between gap-3 mb-3 md:mb-6">
        <div>
          <h2 id="presales-heading" className="text-xl md:text-3xl font-bold md:mb-1">{t.title}</h2>
          <p className="max-md:hidden text-muted-foreground">{t.homeSub}</p>
        </div>
        <Link to={PRESALES_PATH[lang]} className="text-sm font-bold underline shrink-0">{t.seeAll}</Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 max-md:[&>li:nth-child(n+3)]:hidden">
        {list.map((g) => (
          <PresaleCard key={`${g.domain}-${g.artist}`} g={g} lang={lang} placement="home" />
        ))}
      </ul>
    </section>
  );
};
