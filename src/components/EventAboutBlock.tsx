import { eventSeoOverride } from "@/lib/eventSeoOverrides";

/** Texto propio + FAQ de las fichas del plan de enero (lib/eventSeoOverrides). Mismo contenido que el prerender. */
const EventAboutBlock = ({ slug, lang }: { slug?: string | null; lang: "es" | "en" }) => {
  const ov = eventSeoOverride(slug, lang);
  if (!ov) return null;
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: ov.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6 mb-6">
      <h2 className="text-lg sm:text-xl font-bold mb-3">{lang === "es" ? "Sobre el concierto" : "About the concert"}</h2>
      <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">{ov.intro}</p>
      {ov.faq.length > 0 && (
        <>
          <h3 className="text-base font-semibold mt-5 mb-2">{lang === "es" ? "Preguntas frecuentes" : "FAQ"}</h3>
          <dl className="space-y-3">
            {ov.faq.map((f) => (
              <div key={f.q}>
                <dt className="text-sm font-semibold">{f.q}</dt>
                <dd className="text-sm text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        </>
      )}
    </section>
  );
};

export default EventAboutBlock;
