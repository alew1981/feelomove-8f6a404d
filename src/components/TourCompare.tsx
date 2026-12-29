import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Globe2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/track";
import { getEventUrl } from "@/lib/eventUtils";
import {
  COMPARE_TXT, type CompareLang, type TourCompareRow, type TourContent, MIN_COUNTRIES, cityName, compareRows, eur, shortDate,
  tourFaq, tourText, visibleRows,
} from "@/lib/tourCompare";

/** Textos "Gira europea de X" de Contenido para el artista (null si no hay) */
export function useTourContent(artistSlug?: string | null) {
  return useQuery({
    queryKey: ["tour-content", artistSlug],
    queryFn: async () => {
      // La tabla aún no está en los tipos generados de Supabase
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("v_tour_content_live")
        .select("artist_slug, artist_name, seo_title_es, seo_title_en, meta_description_es, meta_description_en, intro_es, intro_en, comparativa_es, comparativa_en, faq_es, faq_en, espana_mejor, espana_mejor_live")
        .eq("artist_slug", artistSlug)
        .maybeSingle();
      if (error) throw error;
      return (data || null) as TourContent | null;
    },
    enabled: !!artistSlug,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

const paragraphs = (txt: string) => txt.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);

/** Filas de v_artist_tour_compare del artista (solo si tiene España y 2+ países) */
export function useTourCompare(artistSlug?: string | null) {
  return useQuery({
    queryKey: ["tour-compare", artistSlug],
    queryFn: async () => {
      // La vista aún no está en los tipos generados de Supabase
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("v_artist_tour_compare")
        .select("artist_slug, artista, ciudad, ciudad_es, pais, es_espana, primera_fecha, slug, entrada_min, hotel_mediana_1n, n_hoteles, total_pp, puesto, n_paises, tiene_espana")
        .eq("artist_slug", artistSlug)
        .eq("tiene_espana", true)
        .gte("n_paises", MIN_COUNTRIES)
        .order("puesto");
      if (error) throw error;
      return (data || []) as TourCompareRow[];
    },
    enabled: !!artistSlug,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

interface Props {
  artistSlug?: string | null;
  artistName: string;
  lang: CompareLang;
  placement: "artist" | "soldout";
  /** Slug del evento actual (ficha agotada): no se repite en la lista */
  excludeSlug?: string | null;
  /** Textos de la gira (solo en la ficha de artista) */
  content?: TourContent | null;
  className?: string;
}

const TourCompare = ({ artistSlug, artistName, lang, placement, excludeSlug, content, className = "" }: Props) => {
  const { data } = useTourCompare(artistSlug);
  const [expanded, setExpanded] = useState(false);
  const rows = compareRows(data, excludeSlug);
  // En la ficha agotada basta con 1 ciudad más; en la de artista hace falta comparar 2+
  if (rows.length < (placement === "soldout" ? 1 : 2)) return null;
  const t = COMPARE_TXT[lang];
  const shown = visibleRows(rows, expanded);
  const headingId = `tour-compare-${placement}`;
  const c = placement === "artist" ? content : null;
  const heading = tourText(c, "seo_title", lang) || (placement === "soldout" ? t.soldOutTitle : t.title(rows[0].artista || artistName));
  const intro = paragraphs(tourText(c, "intro", lang));
  const comparativa = paragraphs(tourText(c, "comparativa", lang));
  const faq = tourFaq(c, lang);

  return (
    <section aria-labelledby={headingId} className={`rounded-2xl border-2 border-foreground bg-card p-4 sm:p-6 ${className}`}>
      <h2 id={headingId} className="font-black text-lg sm:text-xl leading-snug flex items-start gap-2">
        <Globe2 className="h-5 w-5 mt-0.5 shrink-0 text-accent" aria-hidden />
        {heading}
      </h2>
      {intro.map((p, i) => <p key={i} className="text-sm text-foreground/80 mt-2">{p}</p>)}
      <p className={`text-xs text-muted-foreground mb-3 ${intro.length ? "mt-3 font-semibold" : "mt-1"}`}>{t.label}</p>
      <ol className="divide-y divide-border">
        {shown.map((r) => {
          const cheapest = r === rows[0];
          return (
            <li key={r.slug}>
              <Link
                to={getEventUrl(r.slug, false, lang)}
                onClick={() => track("click_compare_city", {
                  artist_slug: r.artist_slug, ciudad: r.ciudad, es_espana: r.es_espana, puesto: rows.indexOf(r) + 1,
                  total_pp: Number(r.total_pp), placement,
                })}
                className={`flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-lg hover:bg-accent/10 ${r.es_espana ? "bg-accent/10" : ""}`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-foreground">{cityName(r, lang)}</span>
                    {r.es_espana && <span className="text-[11px] font-bold uppercase bg-foreground text-background px-1.5 py-0.5 rounded">{t.spain}</span>}
                    {cheapest && <span className="text-[11px] font-bold uppercase bg-accent text-accent-foreground px-1.5 py-0.5 rounded">{t.cheapest}</span>}
                  </span>
                  <span className="block text-xs text-muted-foreground mt-0.5">
                    {shortDate(r.primera_fecha, lang)} · {t.ticket} {eur(r.entrada_min, lang)} · {t.hotel} {eur(r.hotel_mediana_1n, lang)}
                  </span>
                </span>
                <span className="text-lg font-black text-foreground whitespace-nowrap">{eur(r.total_pp, lang)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {shown.length < rows.length || expanded ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-2 text-sm font-bold underline underline-offset-4">
          {expanded ? t.less : t.more(rows.length)}
        </button>
      ) : null}
      <p className="text-xs text-muted-foreground mt-3">
        {rows[0].es_espana ? `${t.spainBest} ` : ""}{t.note}
      </p>
      {comparativa.map((p, i) => <p key={i} className="text-sm text-foreground/80 mt-3">{p}</p>)}
      {faq.length > 0 && (
        <div className="mt-4">
          <h3 className="font-bold text-base mb-1">{t.faq}</h3>
          {faq.map((f) => (
            <details key={f.q} className="border-t border-border py-2">
              <summary className="cursor-pointer font-semibold text-sm">{f.q}</summary>
              <p className="text-sm text-muted-foreground mt-1">{f.a}</p>
            </details>
          ))}
        </div>
      )}
    </section>
  );
};

export default TourCompare;
