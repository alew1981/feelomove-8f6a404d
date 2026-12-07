import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/hooks/useTranslation';
import { getConsent, saveConsent, OPEN_PREFERENCES_EVENT } from '@/lib/consent';

/**
 * Banner de cookies (primera capa). "Rechazar" y "Aceptar" con el mismo peso visual,
 * como pide la AEPD. "Configurar" permite elegir por categorías.
 */
const CookieBanner = () => {
  const { locale, localePath } = useTranslation();
  const isEN = locale === 'en';
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    if (!getConsent()) setOpen(true);
    const onOpen = () => {
      setAnalytics(getConsent()?.analytics ?? false);
      setSettings(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_PREFERENCES_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_PREFERENCES_EVENT, onOpen);
  }, []);

  if (!open) return null;

  const decide = (value: boolean) => {
    saveConsent(value);
    setOpen(false);
    setSettings(false);
  };

  const btn = 'flex-1 min-h-[44px] rounded-full px-5 text-sm font-bold transition-colors';

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-banner-title"
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-[#121212] text-white shadow-2xl p-4 sm:p-5">
        <p id="cookie-banner-title" className="font-bold text-base mb-1">
          {isEN ? 'We use cookies' : 'Usamos cookies'} 🍪
        </p>
        <p className="text-sm text-white/75 leading-relaxed">
          {isEN
            ? 'We use our own and third-party cookies (Google Analytics, Matomo and OpenReplay) to measure how the site is used and improve it. They are only installed if you accept. You can change your choice at any time from "Cookie settings" at the bottom of the page.'
            : 'Usamos cookies propias y de terceros (Google Analytics, Matomo y OpenReplay) para medir el uso de la web y mejorarla. Solo se instalan si las aceptas. Puedes cambiar tu elección cuando quieras desde "Configurar cookies", al pie de la página.'}{' '}
          <Link to={localePath('/politica-cookies')} className="text-[#00FF8F] underline">
            {isEN ? 'Cookie policy' : 'Política de cookies'}
          </Link>
        </p>

        {settings && (
          <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{isEN ? 'Necessary' : 'Necesarias'}</p>
                <p className="text-xs text-white/60">
                  {isEN
                    ? 'Language, favourites and basket, saved in your browser. Always active.'
                    : 'Idioma, favoritos y cesta, guardados en tu navegador. Siempre activas.'}
                </p>
              </div>
              <span className="text-xs font-semibold text-white/60 whitespace-nowrap">{isEN ? 'Always' : 'Siempre'}</span>
            </div>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold">{isEN ? 'Analytics' : 'Analítica'}</p>
                <p className="text-xs text-white/60">
                  {isEN
                    ? 'Google Analytics, Matomo and OpenReplay (session recording) to understand how the site is used.'
                    : 'Google Analytics, Matomo y OpenReplay (grabación de sesiones) para entender cómo se usa la web.'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-1 h-5 w-5 accent-[#00FF8F]"
                aria-label={isEN ? 'Analytics cookies' : 'Cookies de analítica'}
              />
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-col-reverse sm:flex-row gap-2">
          {settings ? (
            <button type="button" onClick={() => decide(analytics)} className={`${btn} bg-white/10 hover:bg-white/20`}>
              {isEN ? 'Save choice' : 'Guardar elección'}
            </button>
          ) : (
            <button type="button" onClick={() => setSettings(true)} className={`${btn} bg-transparent border border-white/20 hover:bg-white/10`}>
              {isEN ? 'Settings' : 'Configurar'}
            </button>
          )}
          <button type="button" onClick={() => decide(false)} className={`${btn} bg-white text-[#121212] hover:bg-white/90`}>
            {isEN ? 'Reject' : 'Rechazar'}
          </button>
          <button type="button" onClick={() => decide(true)} className={`${btn} bg-white text-[#121212] hover:bg-white/90`}>
            {isEN ? 'Accept' : 'Aceptar'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CookieBanner;
