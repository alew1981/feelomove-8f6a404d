import { Link } from 'react-router-dom';
import { useTranslation } from '@/hooks/useTranslation';
import { COMPLIANCE } from '@/config/compliance';

/** Primera capa de información RGPD (art. 11 LOPDGDD), bajo cada formulario que recoge emails */
const NewsletterFirstLayer = ({ className = '' }: { className?: string }) => {
  const { locale, localePath } = useTranslation();
  const isEN = locale === 'en';
  const email = COMPLIANCE.titular.email;
  return (
    <p className={`text-[11px] leading-snug text-muted-foreground/80 ${className}`}>
      {isEN ? (
        <>
          <strong>Data protection.</strong> Controller: Feelomove+. Purpose: send you what you ask for. Legal basis: your consent.
          Providers: Supabase and Resend. Rights: access, erasure and more at{' '}
          <a href={`mailto:${email}`} className="underline">{email}</a>.{' '}
          <Link to={localePath('/politica-privacidad')} className="underline">Privacy policy</Link>.
        </>
      ) : (
        <>
          <strong>Protección de datos.</strong> Responsable: Feelomove+. Finalidad: enviarte lo que pides. Base: tu consentimiento.
          Proveedores: Supabase y Resend. Derechos: acceso, supresión y más en{' '}
          <a href={`mailto:${email}`} className="underline">{email}</a>.{' '}
          <Link to={localePath('/politica-privacidad')} className="underline">Política de privacidad</Link>.
        </>
      )}
    </p>
  );
};

export default NewsletterFirstLayer;
