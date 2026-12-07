import { COMPLIANCE, NEWSLETTER_FN_URL } from '@/config/compliance';

/** Textos exactos que ve la persona; se guardan con cada alta como prueba del consentimiento. */
export const CONSENT_TEXTS = {
  newsletter: {
    es: 'Quiero recibir la newsletter semanal de Feelomove+ con conciertos, festivales y ofertas de entrada + hotel. Puedo darme de baja en cualquier momento.',
    en: 'I want to receive the Feelomove+ weekly newsletter with concerts, festivals and ticket + hotel deals. I can unsubscribe at any time.',
  },
  waitlist: {
    es: 'Avisadme por email cuando haya entradas para este evento.',
    en: 'Email me when tickets for this event are available.',
  },
  firstLayer: {
    es: 'Responsable: el titular de Feelomove+. Finalidad: enviarte la newsletter y, si lo pides, avisarte de este evento. Base: tu consentimiento. Destinatarios: Supabase y Resend como proveedores. Derechos: acceso, rectificación, supresión y más, escribiendo a {email}. Más información en la Política de Privacidad.',
    en: 'Controller: the owner of Feelomove+. Purpose: to send you the newsletter and, if you ask, alert you about this event. Legal basis: your consent. Recipients: Supabase and Resend as providers. Rights: access, rectification, erasure and more by writing to {email}. More information in the Privacy Policy.',
  },
};

export type SubscribeResult = 'pending_confirmation' | 'already_confirmed' | 'waitlist_only' | 'error' | 'disabled';

export async function subscribe(params: {
  email: string;
  locale: 'es' | 'en';
  source: string;
  marketing: boolean;
  waitlist?: boolean;
  eventId?: string;
  name?: string | null;
}): Promise<SubscribeResult> {
  const lang = params.locale;
  const parts: string[] = [];
  if (params.waitlist) parts.push(CONSENT_TEXTS.waitlist[lang]);
  if (params.marketing) parts.push(CONSENT_TEXTS.newsletter[lang]);
  parts.push(CONSENT_TEXTS.firstLayer[lang].replace('{email}', COMPLIANCE.titular.email));
  try {
    const res = await fetch(NEWSLETTER_FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim(),
        locale: lang,
        source: params.source,
        marketing: params.marketing,
        waitlist: !!params.waitlist,
        event_id: params.eventId,
        name: params.name,
        consent_text: parts.join(' | '),
        consent_version: COMPLIANCE.consentVersion,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 503) return 'disabled';
    if (!res.ok || !body.ok) return 'error';
    return body.status as SubscribeResult;
  } catch {
    return 'error';
  }
}
