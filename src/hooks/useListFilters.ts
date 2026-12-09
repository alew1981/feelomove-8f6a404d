import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { countryFromSlug, countryToSlug, type ListFilterValues, type SortKey } from "@/lib/listFilters";

const COUNTRY_KEY = "fm_country";

interface Options {
  /** País por defecto de la página ("ES" en listados generales, "all" en artista) */
  defaultCountry?: string;
  defaultSort?: SortKey;
  /** Valores fijados por la página (p. ej. la ciudad en la página de destino) */
  fixed?: Partial<ListFilterValues>;
}

/** Parámetros de URL de cada filtro (compartibles como deeplink) */
const PARAM = { q: "q", country: "pais", city: "ciudad", genre: "genero", artist: "artista", month: "mes", available: "disponibles", vip: "vip", sort: "orden" } as const;

/**
 * Estado de filtros común a todos los listados, sincronizado con la URL
 * (?pais=paises-bajos&ciudad=Amsterdam&disponibles=1...). El país elegido
 * se recuerda en el navegador para las páginas cuyo valor por defecto es un país.
 */
export function useListFilters({ defaultCountry = "all", defaultSort = "date-asc", fixed = {} }: Options = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCountry = (() => {
    const fromUrl = countryFromSlug(searchParams.get(PARAM.country));
    if (fromUrl) return fromUrl;
    if (defaultCountry !== "all") {
      try {
        const saved = localStorage.getItem(COUNTRY_KEY);
        if (saved) return saved;
      } catch { /* navegación privada */ }
    }
    return defaultCountry;
  })();

  const defaults: ListFilterValues = {
    q: "", country: defaultCountry, city: "all", genre: "all", artist: "all", month: "all",
    available: false, vip: false, sort: defaultSort,
  };

  const [values, setValues] = useState<ListFilterValues>(() => ({
    ...defaults,
    q: searchParams.get(PARAM.q) || "",
    country: initialCountry,
    city: searchParams.get(PARAM.city) || "all",
    genre: searchParams.get(PARAM.genre) || "all",
    artist: searchParams.get(PARAM.artist) || "all",
    month: searchParams.get(PARAM.month) || "all",
    available: searchParams.get(PARAM.available) === "1",
    vip: searchParams.get(PARAM.vip) === "1",
    sort: (searchParams.get(PARAM.sort) as SortKey) || defaultSort,
    ...fixed,
  }));

  // URL ← estado (solo valores distintos del de por defecto; respeta otros parámetros)
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    const put = (key: string, val: string | null) => (val ? next.set(key, val) : next.delete(key));
    put(PARAM.q, values.q || null);
    put(PARAM.country, values.country !== defaultCountry ? countryToSlug(values.country) : null);
    put(PARAM.city, !fixed.city && values.city !== "all" ? values.city : null);
    put(PARAM.genre, !fixed.genre && values.genre !== "all" ? values.genre : null);
    put(PARAM.artist, !fixed.artist && values.artist !== "all" ? values.artist : null);
    put(PARAM.month, !fixed.month && values.month !== "all" ? values.month : null);
    put(PARAM.available, values.available ? "1" : null);
    put(PARAM.vip, values.vip ? "1" : null);
    put(PARAM.sort, values.sort !== defaultSort ? values.sort : null);
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  const set = useCallback(<K extends keyof ListFilterValues>(key: K, value: ListFilterValues[K], persist = true) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      // Al cambiar de país, la ciudad elegida puede no existir en el nuevo país
      if (key === "country") {
        next.city = fixed.city ?? "all";
        if (defaultCountry !== "all" && persist) {
          try { localStorage.setItem(COUNTRY_KEY, String(value)); } catch { /* ignore */ }
        }
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Número de filtros activos del panel (sin contar búsqueda, país ni orden) */
  const activeCount = useMemo(
    () =>
      [
        !fixed.city && values.city !== "all",
        !fixed.genre && values.genre !== "all",
        !fixed.artist && values.artist !== "all",
        !fixed.month && values.month !== "all",
        values.vip,
      ].filter(Boolean).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [values],
  );

  const clear = useCallback(() => {
    setValues((prev) => ({ ...defaults, country: prev.country, q: prev.q, sort: prev.sort, ...fixed }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { values, set, activeCount, clear };
}

export type ListFiltersState = ReturnType<typeof useListFilters>;
