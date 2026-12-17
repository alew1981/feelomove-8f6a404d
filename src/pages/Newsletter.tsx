import { useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { SEOHead } from '@/components/SEOHead';
import FooterNewsletter from '@/components/FooterNewsletter';
import { useTranslation } from '@/hooks/useTranslation';

/** Página de la newsletter: alta y mensajes de confirmación / baja que llegan desde los emails */
const Newsletter = () => {
  const { locale } = useTranslation();
  const isEN = locale === 'en';
  const [params] = useSearchParams();
  const estado = params.get('estado');

  const messages: Record<string, { es: [string, string]; en: [string, string] }> = {
    confirmada: {
      es: ['¡Suscripción confirmada! 🎶', 'Desde ahora recibirás cada semana los mejores conciertos y festivales con hotel cerca. Puedes darte de baja desde cualquier email.'],
      en: ['Subscription confirmed! 🎶', "From now on you'll get the best concerts and festivals with a hotel nearby every week. You can unsubscribe from any email."],
    },
    baja: {
      es: ['Te has dado de baja', 'No volverás a recibir la newsletter. Si ha sido un error, puedes suscribirte de nuevo aquí abajo.'],
      en: ["You've unsubscribed", "You won't receive the newsletter again. If it was a mistake, you can subscribe again below."],
    },
    error: {
      es: ['Enlace no válido', 'Puede que el enlace haya caducado. Vuelve a suscribirte aquí abajo.'],
      en: ['Invalid link', 'The link may have expired. Subscribe again below.'],
    },
  };
  const msg = estado && messages[estado] ? messages[estado][isEN ? 'en' : 'es'] : null;

  return (
    <>
      <SEOHead
        title={isEN ? 'Newsletter | FEELOMOVE+' : 'Newsletter | FEELOMOVE+'}
        description={isEN
          ? 'Weekly newsletter with concerts, festivals and ticket + hotel deals in Spain and Europe.'
          : 'Newsletter semanal con conciertos, festivales y ofertas de entrada + hotel en España y Europa.'}
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-24 pb-16">
          <div className="container mx-auto px-4 max-w-xl">
            {msg && (
              <div className="mb-10 rounded-2xl border border-accent/30 bg-accent/10 p-5">
                <h1 className="text-2xl font-bold text-foreground mb-2">{msg[0]}</h1>
                <p className="text-muted-foreground">{msg[1]}</p>
              </div>
            )}
            {!msg && <h1 className="text-3xl font-bold text-foreground mb-6">Newsletter</h1>}
            <FooterNewsletter source={params.get('origen') === 'preventas' ? 'presales' : 'newsletter_page'} />
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default Newsletter;
