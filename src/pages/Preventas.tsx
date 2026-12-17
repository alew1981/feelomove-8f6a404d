import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { SEOHead } from "@/components/SEOHead";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { track } from "@/lib/track";
import { type PresaleGroup, type PresaleLang, groupPresales, PRESALES_PATH } from "@/lib/presales";
import { COMPLIANCE } from "@/config/compliance";
import { PRESALES_TXT, PresaleCard, usePresales, newsletterHref } from "@/components/Presales";

const Preventas = () => {
  const { locale } = useTranslation();
  const lang: PresaleLang = locale === "en" ? "en" : "es";
  const t = PRESALES_TXT[lang];
  const { data, isLoading } = usePresales();
  const spain = groupPresales(data || [], { spain: true });
  const europe = groupPresales(data || [], { spain: false });

  const block = (title: string, list: PresaleGroup[], placement: string) =>
    list.length ? (
      <section className="mb-10">
        <h2 className="text-xl font-black mb-3">{title}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.map((g) => (
            <PresaleCard key={`${g.domain}-${g.artist}`} g={g} lang={lang} placement={placement} />
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <>
      <SEOHead title={t.seoTitle} description={t.desc} canonical={`https://feelomove.com${PRESALES_PATH[lang]}`} />
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="container mx-auto px-4 py-8 mt-16 max-w-4xl">
          <h1 className="text-3xl sm:text-4xl font-black leading-tight mb-3">{t.title}</h1>
          <p className="text-muted-foreground mb-4">{t.intro}</p>
          {COMPLIANCE.newsletterEnabled && <div className="rounded-2xl bg-muted p-4 mb-8 flex items-center justify-between gap-3">
            <p className="text-sm">{t.alertHint}</p>
            <Link
              to={newsletterHref(lang)}
              onClick={() => track("click_presale_alert", { placement: "presales_top" })}
              className="h-10 px-4 rounded-full bg-foreground text-background flex items-center gap-1 text-sm font-bold shrink-0"
            >
              <Bell className="h-4 w-4" aria-hidden />
              {t.alert}
            </Link>
          </div>}
          {isLoading ? (
            <ul className="grid gap-3 sm:grid-cols-2" aria-hidden>
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />
              ))}
            </ul>
          ) : spain.length + europe.length === 0 ? (
            <p className="text-muted-foreground">{t.empty}</p>
          ) : (
            <>
              {block(t.spain, spain, "presales_spain")}
              {block(t.europe, europe, "presales_europe")}
            </>
          )}
        </main>
        <Footer />
      </div>
    </>
  );
};

export default Preventas;
