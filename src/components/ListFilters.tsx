import { useEffect, useState } from "react";
import { cityLabel } from "@/lib/cityNames";
import { Search, X, SlidersHorizontal, ChevronDown, ChevronUp, Crown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import AvailableToggle from "@/components/AvailableToggle";
import CityChips from "@/components/CityChips";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import { countryName, type SortKey } from "@/lib/listFilters";
import type { ListFiltersState } from "@/hooks/useListFilters";

/**
 * Barra de filtros única para todos los listados de eventos.
 * Móvil: buscador, países, atajos de ciudad, "Con entradas disponibles" y panel "Filtros".
 * Escritorio: buscador, países + disponibles en una fila, y selects en otra.
 */
interface ListFiltersProps {
  state: ListFiltersState;
  /** Códigos de país presentes en los datos con su número de eventos */
  countries?: { code: string; count: number }[];
  /** Ciudad de cada evento del país elegido (con repeticiones), para los atajos */
  eventCities?: (string | null | undefined)[];
  cities?: string[];
  genres?: string[];
  artists?: string[];
  months?: { value: string; label: string }[];
  sortOptions?: SortKey[];
  showVip?: boolean;
  /** Interruptor "Con entradas disponibles" (no aplica a listas de ciudades) */
  showAvailable?: boolean;
  searchPlaceholder?: string;
  /** Textos propios para algunas opciones de orden (p. ej. "Pack más barato") */
  sortLabels?: Partial<Record<SortKey, string>>;
  className?: string;
}

const SORT_LABELS: Record<SortKey, string> = {
  "date-asc": "Fecha (próximos primero)",
  "date-desc": "Fecha (lejanos primero)",
  "price-asc": "Precio (menor a mayor)",
  "price-desc": "Precio (mayor a menor)",
  recent: "Añadidos recientemente",
};

const chipClass = (active: boolean) =>
  cn(
    "shrink-0 inline-flex items-center gap-1.5 h-11 md:h-10 px-4 rounded-full border text-sm font-semibold transition-colors",
    active ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border hover:border-muted-foreground/50",
  );

const ListFilters = ({
  state, countries = [], eventCities, cities, genres, artists, months, sortOptions,
  showVip = false, showAvailable = true, searchPlaceholder, sortLabels, className,
}: ListFiltersProps) => {
  const sortLabel = (k: SortKey) => sortLabels?.[k] ?? SORT_LABELS[k];
  const { t, locale } = useTranslation();
  const { values, set, activeCount, clear } = state;
  const [open, setOpen] = useState(false);
  // En móvil "Con entradas disponibles" va dentro del panel: también cuenta en el botón
  const panelCount = activeCount + (showAvailable && values.available ? 1 : 0);

  const showCountries = countries.length > 1;

  // Si el país elegido (de la URL o recordado en el navegador) no tiene eventos
  // en esta página, se muestran todos en vez de una lista en blanco sin chip marcado.
  useEffect(() => {
    if (countries.length === 0 || values.country === "all") return;
    if (!countries.some((c) => c.code === values.country)) set("country", "all", false);
  }, [countries, values.country, set]);

  const search = (desktop: boolean) => (
    <div className="relative">
      <Search className={cn("absolute top-1/2 -translate-y-1/2 text-muted-foreground", desktop ? "left-4 h-5 w-5" : "left-3 h-4 w-4")} />
      <Input
        type="text"
        placeholder={searchPlaceholder ?? t("Buscar artista, ciudad...")}
        value={values.q}
        onChange={(e) => set("q", e.target.value)}
        aria-label={t("Buscar")}
        className={cn(
          "bg-card focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent",
          desktop ? "pl-12 pr-12 h-12 text-base border-2 border-border rounded-lg" : "pl-10 pr-10 h-11 text-sm border border-border rounded-xl",
        )}
      />
      {values.q && (
        <button
          type="button"
          onClick={() => set("q", "")}
          aria-label={t("Limpiar")}
          className={cn("absolute top-1/2 -translate-y-1/2 h-6 w-6 flex items-center justify-center rounded-full bg-muted hover:bg-muted-foreground/20", desktop ? "right-4" : "right-3")}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );

  const countryChips = showCountries && (
    <div role="group" aria-label={t("País")} className="flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0">
      {countries.map(({ code, count }) => (
        <button key={code} type="button" aria-pressed={values.country === code} className={chipClass(values.country === code)} onClick={() => set("country", code)}>
          {countryName(code, locale)}
          <span className="text-xs font-normal opacity-70">{count}</span>
        </button>
      ))}
      <button type="button" aria-pressed={values.country === "all"} className={chipClass(values.country === "all")} onClick={() => set("country", "all")}>
        {t("Todos los países")}
      </button>
    </div>
  );

  const vipChip = showVip && (
    <button type="button" aria-pressed={values.vip} onClick={() => set("vip", !values.vip)} className={cn(chipClass(values.vip), "h-10")}>
      <Crown className="h-4 w-4" />
      {t("Solo VIP")}
    </button>
  );

  const triggerClass = (active: boolean, desktop: boolean) =>
    cn(
      desktop ? "h-10 px-3 rounded-lg border-2 transition-all" : "h-11 text-sm",
      active && "border-accent bg-accent/10 text-accent",
      desktop && !active && "border-border bg-card hover:border-muted-foreground/50",
    );

  const select = (
    key: "city" | "genre" | "artist" | "month",
    label: string,
    allLabel: string,
    options: { value: string; label: string }[] | undefined,
    desktop: boolean,
  ) => {
    if (!options || options.length === 0) return null;
    const current = values[key];
    const shown = current === "all" ? t(label) : options.find((o) => o.value === current)?.label ?? current;
    return (
      <Select value={current} onValueChange={(v) => set(key, v)}>
        <SelectTrigger className={triggerClass(current !== "all", desktop)} aria-label={t(label)}>
          <span className="truncate text-sm">{shown}</span>
        </SelectTrigger>
        <SelectContent className="max-h-72">
          <SelectItem value="all">{t(allLabel)}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  const asOptions = (list?: string[]) => list?.map((v) => ({ value: v, label: v }));

  const sortSelect = (desktop: boolean) =>
    sortOptions && sortOptions.length > 1 ? (
      <Select value={values.sort} onValueChange={(v) => set("sort", v as SortKey)}>
        <SelectTrigger className={triggerClass(false, desktop)} aria-label={t("Ordenar por")}>
          <span className="truncate text-sm">{t(sortLabel(values.sort))}</span>
        </SelectTrigger>
        <SelectContent>
          {sortOptions.map((s) => (
            <SelectItem key={s} value={s}>{t(sortLabel(s))}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null;

  const selects = (desktop: boolean) => [
    select("city", "Ciudad", "Todas las ciudades", cities?.map((v) => ({ value: v, label: cityLabel(v, locale) })), desktop),
    select("genre", "Género", "Todos los géneros", asOptions(genres), desktop),
    select("artist", "Artista", "Todos los artistas", asOptions(artists), desktop),
    select("month", "Mes", "Todos los meses", months, desktop),
    sortSelect(desktop),
  ].filter(Boolean);

  const desktopSelects = selects(true);
  const mobileSelects = selects(false);

  return (
    <div className={className}>
      {/* Móvil (rediseño fase 1, 24/12): buscador + botón de filtros en una línea, ciudades debajo;
          países, disponibles y el resto van dentro del panel. La barra queda fija bajo la cabecera. */}
      <div className="md:hidden mb-3">
        <div className="sticky top-16 z-30 -mx-4 px-4 pt-1 pb-2 bg-background/95 backdrop-blur space-y-2">
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">{search(false)}</div>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label={t("Filtros")}
              className={cn(
                "shrink-0 inline-flex items-center gap-1.5 h-11 px-3 rounded-xl border text-sm font-semibold max-w-[46%]",
                open || panelCount > 0 ? "border-foreground bg-foreground text-background" : "border-border bg-card",
              )}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span className="truncate">{showCountries && values.country !== "all" ? countryName(values.country, locale) : t("Filtros")}</span>
              {panelCount > 0 && <span className="bg-accent text-accent-foreground text-xs px-1.5 rounded-full">{panelCount}</span>}
              {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
            </button>
          </div>
          {eventCities && <CityChips eventCities={eventCities} value={values.city} onChange={(c) => set("city", c)} />}
        </div>
        {open && (
          <div className="mt-2 p-3 bg-card border border-border rounded-lg space-y-3">
            {countryChips}
            {showAvailable && <AvailableToggle checked={values.available} onChange={(v) => set("available", v)} className="h-11 w-full justify-between" />}
            {mobileSelects.length > 0 && <div className="grid grid-cols-2 gap-2">{mobileSelects}</div>}
            {vipChip}
            <div className="flex gap-2">
              {activeCount > 0 && (
                <button type="button" onClick={() => { clear(); setOpen(false); }} className="flex-1 h-11 rounded-lg border border-border text-sm font-semibold">
                  {t("Limpiar filtros")}
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="flex-1 h-11 rounded-lg bg-foreground text-background text-sm font-semibold">
                {locale === "en" ? "Show results" : "Ver resultados"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Escritorio */}
      <div className="hidden md:block space-y-3 mb-6">
        {search(true)}
        <div className="flex flex-wrap items-center gap-2">
          {countryChips}
          {showCountries && showAvailable && <span className="w-px h-6 bg-border mx-1" aria-hidden="true" />}
          {showAvailable && <AvailableToggle checked={values.available} onChange={(v) => set("available", v)} />}
          {vipChip}
        </div>
        {desktopSelects.length > 0 && (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${desktopSelects.length}, minmax(0, 1fr))` }}>
            {desktopSelects}
          </div>
        )}
        {activeCount > 0 && (
          <div className="flex justify-end">
            <button type="button" onClick={clear} className="text-sm text-muted-foreground hover:text-destructive transition-colors underline">
              {t("Limpiar filtros")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ListFilters;

/** Cuenta eventos por país (para los chips de país), España primero */
export const countCountries = (codes: string[]) => {
  const m = new Map<string, number>();
  codes.forEach((c) => m.set(c, (m.get(c) || 0) + 1));
  return [...m.entries()]
    .sort((a, b) => (a[0] === "ES" ? -1 : b[0] === "ES" ? 1 : b[1] - a[1]))
    .map(([code, count]) => ({ code, count }));
};
