import type { ReactNode } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { SEOHead } from '@/components/SEOHead';
import Breadcrumbs from '@/components/Breadcrumbs';
import { useTranslation } from '@/hooks/useTranslation';
import { COMPLIANCE } from '@/config/compliance';

interface Props {
  titleEs: string;
  titleEn: string;
  descEs: string;
  descEn: string;
  children: (isEN: boolean) => ReactNode;
}

/** Plantilla común de Aviso Legal, Privacidad y Cookies */
const LegalPage = ({ titleEs, titleEn, descEs, descEn, children }: Props) => {
  const { locale, localePath } = useTranslation();
  const isEN = locale === 'en';
  const title = isEN ? titleEn : titleEs;
  return (
    <>
      <SEOHead
        title={`${title} | FEELOMOVE+`}
        description={isEN ? descEn : descEs}
        breadcrumbs={[{ name: isEN ? 'Home' : 'Inicio', url: localePath('/') }, { name: title }]}
      />
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-20 pb-16">
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="mb-4"><Breadcrumbs /></div>
            <h1 className="text-3xl font-bold mt-6 mb-2 text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground/70 mb-8">
              {isEN ? `Last updated: ${COMPLIANCE.legalUpdated.en}` : `Última actualización: ${COMPLIANCE.legalUpdated.es}`}
            </p>
            <div className="legal-text max-w-none text-muted-foreground space-y-6 text-[15px] leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_a]:text-accent [&_a]:underline [&_table]:w-full [&_table]:text-sm [&_th]:text-left [&_th]:text-foreground [&_th]:py-2 [&_th]:pr-3 [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top [&_tr]:border-b [&_tr]:border-border">
              {children(isEN)}
            </div>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
};

export default LegalPage;
