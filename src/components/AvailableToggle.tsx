import { Ticket } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

/** Interruptor "Con entradas disponibles": solo eventos con precio y no agotados. */
/**
 * ¿Quedan entradas a la venta? Si la vista trae has_real_availability (dato de Ticketmaster
 * por nivel de precio), manda ese dato; si no, se usa precio > 0 y no agotado.
 */
export const isEventAvailableForSale = (e: { price_min_incl_fees?: number | null; sold_out?: boolean | null; has_real_availability?: boolean | null }) =>
  e.sold_out !== true &&
  (typeof e.has_real_availability === "boolean" ? e.has_real_availability : Number(e.price_min_incl_fees || 0) > 0);

const AvailableToggle = ({ checked, onChange, className }: { checked: boolean; onChange: (v: boolean) => void; className?: string }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex items-center gap-2 h-10 px-4 rounded-full border-2 text-sm font-semibold transition-all",
        checked ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card hover:border-muted-foreground/50",
        className,
      )}
    >
      <Ticket className="h-4 w-4" />
      {t("Con entradas disponibles")}
      <span
        className={cn(
          "relative inline-block h-5 w-9 rounded-full transition-colors",
          checked ? "bg-accent-foreground/30" : "bg-muted",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-background shadow transition-all",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
};

export default AvailableToggle;
