import { track } from "@/lib/track";
import { useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { COMPLIANCE } from '@/config/compliance';
import { CONSENT_TEXTS, subscribe } from '@/lib/newsletter';
import NewsletterFirstLayer from '@/components/NewsletterFirstLayer';

const IconMail = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const FooterNewsletter = ({ source = 'footer_newsletter' }: { source?: string }) => {
  const { t, locale } = useTranslation();
  const isEN = locale === 'en';
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Desactivado hasta tener los datos del titular (ver src/config/compliance.ts)
  if (!COMPLIANCE.newsletterEnabled) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !consent || status === 'loading') return;
    setStatus('loading');
    const r = await subscribe({ email, locale: isEN ? 'en' : 'es', source, marketing: true });
    if (r === 'pending_confirmation' || r === 'already_confirmed') {
      setStatus('success');
      track('newsletter_signup', { source });
      setEmail('');
    } else {
      setStatus('error');
    }
  };

  if (status === 'success') {
    return (
      <div className="text-center md:text-left py-4">
        <p className="text-accent font-semibold text-lg">📩 {isEN ? 'Check your inbox' : 'Revisa tu correo'}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {isEN
            ? 'We have sent you an email. Click the button inside to confirm your subscription.'
            : 'Te hemos enviado un email. Pulsa el botón que contiene para confirmar tu suscripción.'}
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto md:mx-0">
      <h3 className="font-bold text-lg text-foreground mb-1">
        {t('No te pierdas nada')}
      </h3>
      <p className="text-sm text-muted-foreground mb-4">
        {isEN
          ? 'Weekly newsletter: concerts, festivals and ticket + hotel deals.'
          : 'Newsletter semanal: conciertos, festivales y ofertas de entrada + hotel.'}
      </p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <IconMail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              type="email"
              required
              maxLength={255}
              autoComplete="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (status === 'error') setStatus('idle'); }}
              placeholder={t('Tu email')}
              aria-label={t('Tu email')}
              className="pl-9"
              disabled={status === 'loading'}
            />
          </div>
          <Button type="submit" size="default" disabled={!email || !consent || status === 'loading'}>
            {status === 'loading' ? '...' : t('Suscribirme')}
          </Button>
        </div>
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#00FF8F]"
            required
          />
          <span className="text-xs text-muted-foreground leading-snug">{CONSENT_TEXTS.newsletter[isEN ? 'en' : 'es']}</span>
        </label>
      </form>

      {status === 'error' && (
        <p className="text-sm text-destructive mt-2">
          {t('Algo ha fallado. Inténtalo de nuevo.')}
        </p>
      )}

      <NewsletterFirstLayer className="mt-3" />
    </div>
  );
};

export default FooterNewsletter;
