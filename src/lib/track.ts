// Envía eventos de conversión a GTM/GA4 vía dataLayer.
// Si GTM aún no ha cargado, el evento queda en dataLayer y se procesa al cargar.
export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: Array<Record<string, unknown>> };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, page_path: window.location.pathname, ...params });
}
