import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

/**
 * Confianza y ventajas de reservar con Feelomove+.
 * - variant="badge": una línea "Compra segura en [logo Ticketmaster]" (junto a las entradas).
 * - variant="full": logo + 4 ventajas (home y página de evento).
 * Somos afiliados de Ticketmaster, no partners oficiales: no decir "partner" ni "oficial" sobre nosotros.
 * Los textos describen solo lo que la web hace hoy: no prometer precios más bajos.
 */
interface TrustBenefitsProps {
  variant?: "badge" | "full";
  className?: string;
  /** Fondo oscuro: usa el logo blanco */
  onDark?: boolean;
}

export const TicketmasterLogo = ({ onDark = false, className = "h-4" }: { onDark?: boolean; className?: string }) => (
  <>
    <img
      src={onDark ? "/partners/ticketmaster-white.svg" : "/partners/ticketmaster-blue.svg"}
      alt="Ticketmaster"
      width={120}
      height={16}
      loading="lazy"
      decoding="async"
      className={cn("w-auto", !onDark && "dark:hidden", className)}
    />
    {!onDark && (
      <img
        src="/partners/ticketmaster-white.svg"
        alt=""
        aria-hidden="true"
        width={120}
        height={16}
        loading="lazy"
        decoding="async"
        className={cn("w-auto hidden dark:inline", className)}
      />
    )}
  </>
);

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const TrustBenefits = ({ variant = "full", className, onDark = false }: TrustBenefitsProps) => {
  const { t } = useTranslation();

  if (variant === "badge") {
    return (
      <div className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
        <Icon d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <span>{t('Compra segura en')}</span>
        <TicketmasterLogo onDark={onDark} className="h-[14px]" />
      </div>
    );
  }

  const benefits = [
    {
      icon: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M9 12l2 2 4-4",
      title: t('Compra en Ticketmaster'),
      text: t('Pagas tus entradas directamente en la web de Ticketmaster.'),
    },
    {
      icon: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6",
      title: t('Hotel cerca del concierto'),
      text: t('Eliges entre hoteles junto al recinto, con la distancia a la vista.'),
    },
    {
      icon: "M4 7h16M4 12h16M4 17h10",
      title: t('Precio total del plan'),
      text: t('Entradas y hotel sumados en un solo precio, también por persona.'),
    },
    {
      icon: "M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
      title: t('Todo en un sitio'),
      text: t('Fechas, entradas, hoteles y mapa del evento sin saltar entre webs.'),
    },
  ];

  return (
    <section
      aria-labelledby="why-feelomove-heading"
      className={cn("rounded-2xl bg-foreground text-background p-5 sm:p-8", className)}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <h2 id="why-feelomove-heading" className="text-xl sm:text-2xl font-bold tracking-tight">
          {t('Por qué reservar con')} feelomove<span className="text-accent">+</span>
        </h2>
        <div className="flex items-center gap-2 text-sm text-background/80">
          <span>{t('Compra segura en')}</span>
          <TicketmasterLogo onDark className="h-[15px]" />
        </div>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {benefits.map((b) => (
          <li key={b.title} className="flex gap-3">
            <span className="h-10 w-10 shrink-0 rounded-xl bg-background/10 text-accent flex items-center justify-center">
              <Icon d={b.icon} />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-bold text-[15px]">{b.title}</span>
              <span className="text-sm text-background/80 leading-snug">{b.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs text-background/70 leading-snug">
        {t('Feelomove+ es afiliado de Ticketmaster: si compras a través de nuestros enlaces podemos recibir una comisión, sin coste extra para ti.')}
      </p>
    </section>
  );
};

export default TrustBenefits;
