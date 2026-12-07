import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

/**
 * Evento que ya no existe (caducado o retirado): en vez de una página vacía
 * ("soft 404" para Google), llevamos al usuario a la página del artista si
 * el principio del slug coincide con un artista con conciertos próximos.
 * Ej.: /conciertos/hard-gz-bilbao-1 → /conciertos/hard-gz
 * Si no hay coincidencia, se muestra el contenido de fallback (noindex).
 */
const candidatesFromSlug = (slug: string): string[] => {
  const parts = slug.toLowerCase().split("-").filter(Boolean);
  const out: string[] = [];
  // Del más largo al más corto, sin el slug completo (ese ya no existe)
  for (let n = parts.length - 1; n >= 1; n--) out.push(parts.slice(0, n).join("-"));
  return out.slice(0, 8);
};

interface Props {
  slug: string;
  locale: string;
  children: ReactNode;
}

const ArtistFallbackRedirect = ({ slug, locale, children }: Props) => {
  const [target, setTarget] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const candidates = candidatesFromSlug(slug);
    if (candidates.length === 0) {
      setTarget(null);
      return;
    }
    (async () => {
      try {
        const { data } = await (supabase
          .from("mv_attractions" as any)
          .select("attraction_slug, event_count") as any)
          .in("attraction_slug", candidates);
        const rows = ((data || []) as Array<{ attraction_slug: string; event_count: number | null }>)
          .filter((r) => r.attraction_slug && Number(r.event_count || 0) > 0)
          .sort((a, b) => b.attraction_slug.length - a.attraction_slug.length);
        if (!cancelled) setTarget(rows[0]?.attraction_slug ?? null);
      } catch {
        if (!cancelled) setTarget(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (target) {
    const base = locale === "en" ? "/en/tickets" : "/conciertos";
    return <Navigate to={`${base}/${target}`} replace />;
  }
  // Mientras busca (undefined) o sin coincidencia (null): contenido normal de "no encontrado"
  return <>{children}</>;
};

export default ArtistFallbackRedirect;
