// ticketmaster-prices-updater v31 (2026-12-08)
// Precios MFX de los eventos de España con muy poca escritura en la base de datos:
// - La cola sale de la RPC tm_price_queue('spain', N): pendientes primero y después re-comprobación
//   cada 24 h (eventos en <60 días) o 72 h (resto).
// - Los resultados se guardan con la RPC tm_save_prices('spain', filas): solo reescribe el evento
//   si el precio cambió (o si estaba pendiente); la comprobación va a tm_price_checks (fila mínima).
// - Errores de API: el evento sigue pendiente y se reintenta en la próxima comprobación.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BATCH_SIZE = 50;
const CONCURRENCY = 5;      // peticiones simultáneas a Ticketmaster
const PAUSE_MS = 1000;      // pausa entre bloques (límite ~5 req/s)
const MFX_BASE = "https://app.ticketmaster.eu/mfxapi/v2";

type Level = { face_value?: string | number; ticket_fees?: string | number };
type PriceType = { price_levels?: Level[] };

function extractPrices(priceTypes: PriceType[]) {
  let minExcl = Infinity, maxExcl = 0, minIncl = Infinity, maxIncl = 0;
  for (const t of priceTypes) {
    for (const l of t.price_levels ?? []) {
      const face = parseFloat(String(l.face_value ?? ""));
      const fees = parseFloat(String(l.ticket_fees ?? "0"));
      if (isNaN(face) || face <= 0) continue;
      const total = face + (isNaN(fees) ? 0 : fees);
      minExcl = Math.min(minExcl, face);
      maxExcl = Math.max(maxExcl, face);
      minIncl = Math.min(minIncl, total);
      maxIncl = Math.max(maxIncl, total);
    }
  }
  if (minIncl === Infinity) return null;
  return {
    price_min_excl_fees: minExcl,
    price_max_excl_fees: maxExcl,
    price_min_incl_fees: minIncl,
    price_max_incl_fees: maxIncl,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const started = Date.now();
  const apiKey = Deno.env.get("TICKETMASTER_API_KEY");
  if (!apiKey) {
    console.error("[prices-updater] Falta el secret TICKETMASTER_API_KEY. No se procesa nada.");
    return json({ error: "Missing TICKETMASTER_API_KEY secret" }, 500);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: events, error } = await supabase.rpc("tm_price_queue", { p_domain: "spain", p_limit: BATCH_SIZE });
  if (error) {
    console.error("[prices-updater] Error leyendo la cola:", error.message);
    return json({ error: error.message }, 500);
  }
  if (!events || events.length === 0) {
    console.log("[prices-updater] Cola vacía");
    return json({ processed: 0 });
  }

  const results: Record<string, unknown>[] = [];
  let withPrices = 0, withoutPrices = 0, errors = 0;
  const errorCodes: Record<string, number> = {};

  for (let i = 0; i < events.length; i += CONCURRENCY) {
    const chunk = events.slice(i, i + CONCURRENCY);
    await Promise.all(chunk.map(async ({ id }: { id: string }) => {
      try {
        const url = `${MFX_BASE}/events/${encodeURIComponent(id)}/prices?apikey=${apiKey}&domain=spain&lang=es-es`;
        const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
        if (!res.ok) {
          errors++;
          errorCodes[res.status] = (errorCodes[res.status] ?? 0) + 1;
          results.push({ id, domain: "spain", status: "error" });
          return;
        }
        const body = await res.json();
        const priceTypes: PriceType[] = body?.event?.price_types ?? [];
        const prices = priceTypes.length ? extractPrices(priceTypes) : null;
        if (prices) {
          withPrices++;
          results.push({ id, domain: "spain", status: "price", ...prices, ticket_types: { currency: "EUR", price_types: priceTypes } });
        } else {
          withoutPrices++;
          results.push({ id, domain: "spain", status: "noprice" });
        }
      } catch (e) {
        errors++;
        errorCodes["exception"] = (errorCodes["exception"] ?? 0) + 1;
        console.warn(`[prices-updater] Fallo en ${id}: ${e instanceof Error ? e.message : String(e)}`);
        results.push({ id, domain: "spain", status: "error" });
      }
    }));
    if (i + CONCURRENCY < events.length) await sleep(PAUSE_MS);
  }

  const { data: saved, error: saveErr } = await supabase.rpc("tm_save_prices", { p_target: "spain", p_rows: results });
  if (saveErr) console.error("[prices-updater] Error guardando:", saveErr.message);

  const summary = {
    processed: events.length,
    with_prices: withPrices,
    without_prices: withoutPrices,
    errors,
    error_codes: errorCodes,
    saved: saveErr ? { error: saveErr.message } : saved,
    duration_ms: Date.now() - started,
  };
  console.log(`[prices-updater] Results: ${JSON.stringify(summary)}`);
  return json(summary);
});
