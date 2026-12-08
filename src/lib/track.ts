// Envía eventos de conversión a GA4.
// 1) dataLayer.push({event}) para GTM (por si algún día se crea la etiqueta allí).
// 2) La misma llamada en formato gtag('event', ...) dirigida a GA4: la etiqueta de Google que
//    carga GTM lee la cola de dataLayer, así que el evento llega a GA4 sin tocar GTM.
// Si GTM aún no ha cargado, todo queda en dataLayer y se procesa al cargar.
export const GA4_ID = "G-T71XCNBZGQ";

export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { dataLayer?: Array<unknown> };
  w.dataLayer = w.dataLayer || [];
  const payload = { page_path: window.location.pathname, ...params };
  w.dataLayer.push({ event, ...payload });
  gtagEvent(event, payload);
}

// gtag() estándar: la etiqueta de Google necesita el objeto `arguments`
function gtagEvent(..._args: unknown[]) {
  const w = window as unknown as { dataLayer: Array<unknown> };
  const [event, params] = _args as [string, Record<string, unknown>];
  // eslint-disable-next-line prefer-rest-params
  const args = (function (..._a: unknown[]) { return arguments; })("event", event, { ...params, send_to: GA4_ID });
  w.dataLayer.push(args);
}
