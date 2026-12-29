import { useEffect, useState } from "react";
import { browserSnapshotApi } from "@/lib/staticSnapshot";

/** La copia de datos se considera "al día" hasta 36 h; después se avisa de la fecha de los precios */
const STALE_MS = 36 * 60 * 60 * 1000;

/**
 * Aviso honesto cuando los precios salen de una copia con más de 36 h (p. ej. corte de Supabase
 * del 28/12/2026 al ~20/1/2027): la fecha de la copia y que el precio final está en la web de venta.
 */
export default function SnapshotNotice({ locale }: { locale: string }) {
  const [date, setDate] = useState<Date | null>(null);
  useEffect(() => {
    let alive = true;
    browserSnapshotApi
      .manifest()
      .then((m) => {
        const d = m?.generated_at ? new Date(m.generated_at) : null;
        if (alive && d && !isNaN(d.getTime()) && Date.now() - d.getTime() > STALE_MS) setDate(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  if (!date) return null;
  const day = date.toLocaleDateString(locale === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
  return (
    <p className="text-xs text-muted-foreground mt-2" role="note">
      {locale === "en"
        ? `Prices and availability as of ${day}. You'll see the final price and live availability on the seller's site before paying.`
        : `Precios y disponibilidad del ${day}. El precio final y si quedan entradas los ves en la web de venta antes de pagar.`}
    </p>
  );
}
