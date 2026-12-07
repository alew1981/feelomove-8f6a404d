/**
 * RGPD / LSSI — interruptores y datos del titular.
 *
 * Todo está montado pero DESACTIVADO hasta que Alex pase los datos del titular
 * y un asesor revise los textos. Para activar:
 *   1. Rellenar `titular`.
 *   2. Poner a true `legalPagesEnabled`, `cookieBannerEnabled` y `newsletterEnabled`.
 *   3. En Supabase: app_settings.newsletter_enabled = true (lo comprueba la Edge Function `newsletter`).
 */
export const COMPLIANCE = {
  /** Banner de cookies: bloquea GTM (GA4, Matomo, OpenReplay) hasta que la persona acepte. */
  cookieBannerEnabled: false,
  /** Formularios de newsletter y aviso de entradas (con doble confirmación por email). */
  newsletterEnabled: false,
  /** Aviso Legal, Política de Cookies y Política de Privacidad nueva. */
  legalPagesEnabled: false,

  titular: {
    /** Nombre y apellidos o razón social */
    nombre: '',
    /** NIF / CIF */
    nif: '',
    /** Domicilio completo */
    domicilio: '',
    /** Datos registrales si es sociedad (Registro Mercantil, tomo, folio, hoja). Vacío si es autónomo. */
    registro: '',
    email: 'hola@feelomove.com',
  },

  /** Versión de los textos de consentimiento (se guarda con cada alta como prueba). Cambiarla si cambia el texto. */
  consentVersion: 'newsletter-v1-2026-12',
  cookieConsentVersion: 'cookies-v1-2026-12',
  /** Fecha que aparece en los textos legales */
  legalUpdated: { es: 'diciembre de 2026', en: 'December 2026' },
} as const;

export const NEWSLETTER_FN_URL = 'https://wcyjuytpxxqailtixept.supabase.co/functions/v1/newsletter';

/** Texto de un dato del titular, o un marcador visible si falta */
export function titularField(value: string, isEN: boolean): string {
  return value || (isEN ? '[pending]' : '[pendiente]');
}
