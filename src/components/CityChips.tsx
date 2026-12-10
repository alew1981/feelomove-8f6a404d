import { useMemo } from "react";
import { cityLabel } from "@/lib/cityNames";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

/**
 * Atajos de ciudad para listados en móvil (Fase 3 mobile-first).
 * Muestra las ciudades con más eventos como chips de 44px que se deslizan en horizontal.
 */
interface CityChipsProps {
  /** Ciudad de cada evento (con repeticiones): se ordenan por número de eventos */
  eventCities: (string | null | undefined)[];
  value: string;
  onChange: (city: string) => void;
  max?: number;
  className?: string;
}

const CityChips = ({ eventCities, value, onChange, max = 8, className }: CityChipsProps) => {
  const { t, locale } = useTranslation();

  const top = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of eventCities) if (c) counts.set(c, (counts.get(c) || 0) + 1);
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    const list = sorted.slice(0, max);
    if (value !== "all" && !list.includes(value)) list.unshift(value);
    return list;
  }, [eventCities, max, value]);

  if (top.length < 2) return null;

  const chip = (active: boolean) =>
    cn(
      "shrink-0 h-11 px-4 rounded-full border text-sm font-semibold transition-colors",
      active ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border"
    );

  return (
    <div role="group" aria-label={t("Ciudad")} className={cn("flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-1", className)}>
      <button type="button" aria-pressed={value === "all"} className={chip(value === "all")} onClick={() => onChange("all")}>
        {t("Todas")}
      </button>
      {top.map((city) => (
        <button
          key={city}
          type="button"
          aria-pressed={value === city}
          className={chip(value === city)}
          onClick={() => onChange(value === city ? "all" : city)}
        >
          {cityLabel(city, locale)}
        </button>
      ))}
    </div>
  );
};

export default CityChips;
