/**
 * Consentimiento de cookies (LSSI art. 22.2 + guía AEPD) y carga de GTM.
 *
 * - Banner desactivado (COMPLIANCE.cookieBannerEnabled = false): GTM se carga como antes
 *   (en la primera interacción o 3 s después de cargar la página).
 * - Banner activado: GTM (y con él GA4, Matomo y OpenReplay) NO se carga hasta que la
 *   persona acepta la analítica. Si rechaza, no se carga nada de terceros.
 * Además se envía Google Consent Mode v2 para que GTM conozca el estado.
 */
import { COMPLIANCE } from '@/config/compliance';

const GTM_ID = 'GTM-5VPZ5LH';
const STORAGE_KEY = 'fm_cookie_consent';
export const OPEN_PREFERENCES_EVENT = 'fm:open-cookie-preferences';

export interface ConsentState {
  analytics: boolean;
  version: string;
  date: string;
}

type DL = Array<unknown>;
function dl(): DL {
  const w = window as unknown as { dataLayer?: DL };
  w.dataLayer = w.dataLayer || [];
  return w.dataLayer;
}
// gtag() estándar: Consent Mode necesita `arguments`, no un objeto
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  dl().push(arguments);
}

export function getConsent(): ConsentState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as ConsentState;
    if (c.version !== COMPLIANCE.cookieConsentVersion) return null;
    // La AEPD recomienda volver a preguntar como máximo cada 24 meses
    if (Date.now() - new Date(c.date).getTime() > 1000 * 60 * 60 * 24 * 365 * 2) return null;
    return c;
  } catch {
    return null;
  }
}

/**
 * Tráfico interno (Alex y equipo): con ?fm_interno=1 en cualquier URL, este navegador queda
 * marcado y no carga GTM (ni GA4, Matomo ni OpenReplay), aunque cambie la IP.
 * ?fm_interno=0 quita la marca. Se guarda en localStorage y en una cookie de 2 años.
 */
const INTERNAL_KEY = 'fm_interno';
export function isInternalVisitor(): boolean {
  try {
    const p = new URLSearchParams(location.search).get(INTERNAL_KEY);
    if (p === '1') {
      localStorage.setItem(INTERNAL_KEY, '1');
      document.cookie = `${INTERNAL_KEY}=1; max-age=${60 * 60 * 24 * 730}; path=/; SameSite=Lax`;
    } else if (p === '0') {
      localStorage.removeItem(INTERNAL_KEY);
      document.cookie = `${INTERNAL_KEY}=; max-age=0; path=/`;
    }
    return localStorage.getItem(INTERNAL_KEY) === '1' || /(?:^|;\s*)fm_interno=1/.test(document.cookie);
  } catch {
    return false;
  }
}

let gtmLoaded = false;
function loadGTM() {
  if (gtmLoaded) return;
  // Ya cargado desde el <head> de index.html (sin banner de cookies)
  if ((window as unknown as { __fmGtmLoaded?: boolean }).__fmGtmLoaded) { gtmLoaded = true; return; }
  // Navegadores automatizados (bots, headless): no cargar analítica para no ensuciar GA4
  if (typeof navigator !== 'undefined' && (navigator as Navigator & { webdriver?: boolean }).webdriver) return;
  if (isInternalVisitor()) {
    gtmLoaded = true;
    console.info('[Feelomove] Tráfico interno: analítica desactivada en este navegador (?fm_interno=0 para reactivarla).');
    return;
  }
  gtmLoaded = true;
  dl().push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  s.async = true;
  document.head.appendChild(s);
}

/** Borra las cookies de analítica que ya existan (al rechazar o retirar el consentimiento) */
function clearAnalyticsCookies() {
  const host = location.hostname.replace(/^www\./, '');
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim();
    if (/^(_ga|_gid|_gat|_pk_|mtm_|_hj|__or|or_)/i.test(name)) {
      for (const domain of ['', `; domain=${host}`, `; domain=.${host}`]) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
      }
    }
  });
}

export function saveConsent(analytics: boolean) {
  const prev = getConsent();
  const state: ConsentState = { analytics, version: COMPLIANCE.cookieConsentVersion, date: new Date().toISOString() };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* modo privado */ }
  gtag('consent', 'update', {
    analytics_storage: analytics ? 'granted' : 'denied',
    ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  });
  if (analytics) {
    loadGTM();
  } else {
    clearAnalyticsCookies();
    // Si la analítica ya estaba cargada y se retira el consentimiento, recargar para descargarla
    if (prev?.analytics && gtmLoaded) location.reload();
  }
}

export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT));
}

/** Se llama una vez al arrancar la app */
export function initAnalytics() {
  if (typeof window === 'undefined') return;
  // Marca/desmarca tráfico interno al llegar con ?fm_interno=1|0
  isInternalVisitor();

  if (!COMPLIANCE.cookieBannerEnabled) {
    // Comportamiento anterior (sin banner): carga en la primera interacción o a los 3 s
    const events = ['scroll', 'mousemove', 'touchstart', 'keydown', 'click'];
    const onFirst = () => { events.forEach((e) => window.removeEventListener(e, onFirst, true)); loadGTM(); };
    events.forEach((e) => window.addEventListener(e, onFirst, { passive: true, capture: true, once: true }));
    const fallback = () => setTimeout(() => {
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: object) => void }).requestIdleCallback;
      if (ric) ric(loadGTM, { timeout: 2000 }); else loadGTM();
    }, 3000);
    if (document.readyState === 'complete') fallback(); else window.addEventListener('load', fallback, { once: true });
    return;
  }

  // Con banner: Consent Mode v2 por defecto denegado
  gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    functionality_storage: 'granted', security_storage: 'granted', wait_for_update: 500,
  });
  const c = getConsent();
  if (c?.analytics) {
    gtag('consent', 'update', { analytics_storage: 'granted' });
    loadGTM();
  }
}
