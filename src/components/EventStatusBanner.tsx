import { Link } from "react-router-dom";
import { AlertCircle, Calendar, XCircle, Clock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export type EventStatusType = 'cancelled' | 'rescheduled' | 'past' | 'scheduled';

interface EventStatusBannerProps {
  status: EventStatusType;
  eventName?: string;
  eventDate?: string;
  className?: string;
  locale?: string;
  /** Eventos pasados: enlace a las próximas fechas del artista */
  artistName?: string;
  artistHref?: string;
}

/**
 * Visual banner component to inform users about event status
 * Used for cancelled, rescheduled, or past events while keeping pages accessible for SEO
 */
export const EventStatusBanner = ({ 
  status, 
  eventName,
  eventDate,
  className,
  locale = 'es',
  artistName,
  artistHref,
}: EventStatusBannerProps) => {
  if (status === 'scheduled') return null;

  const config = {
    cancelled: {
      icon: XCircle,
      title: 'Evento Cancelado',
      description: 'Este evento ha sido cancelado. Te recomendamos explorar otros eventos similares.',
      variant: 'destructive' as const,
      bgClass: 'bg-destructive/10 border-destructive/50',
      iconClass: 'text-destructive',
    },
    rescheduled: {
      icon: Clock,
      title: 'Evento Reprogramado',
      description: 'Este evento ha sido reprogramado. Consulta las nuevas fechas a continuación.',
      variant: 'default' as const,
      bgClass: 'bg-amber-500/10 border-amber-500/50',
      iconClass: 'text-amber-500',
    },
    past: {
      icon: Calendar,
      title: 'Evento Finalizado',
      description: 'Este evento ya ha tenido lugar. Explora próximos eventos similares.',
      variant: 'default' as const,
      bgClass: 'bg-muted border-muted-foreground/30',
      iconClass: 'text-muted-foreground',
    },
  };

  const en = locale === 'en';
  if (en) {
    config.cancelled.title = 'Event cancelled';
    config.cancelled.description = 'This event has been cancelled. Take a look at other similar events.';
    config.rescheduled.title = 'Event rescheduled';
    config.rescheduled.description = 'This event has been rescheduled. See the new dates below.';
    config.past.title = 'This event has already taken place';
    config.past.description = 'Check out upcoming dates and similar events.';
  } else {
    config.past.title = 'Este evento ya se ha celebrado';
    config.past.description = 'Mira las próximas fechas y eventos parecidos.';
  }
  const { icon: Icon, title, description, bgClass, iconClass } = config[status];

  return (
    <Alert className={cn(bgClass, 'mb-6', className)}>
      <Icon className={cn('h-5 w-5', iconClass)} />
      <AlertTitle className="font-semibold">{title}</AlertTitle>
      <AlertDescription className="text-muted-foreground">
        {description}
        {status === 'past' && (
          <span className="block mt-1 text-sm">
            {artistHref && artistName ? (
              <Link to={artistHref} className="text-accent font-semibold hover:underline">
                {en ? `See upcoming ${artistName} dates` : `Ver próximas fechas de ${artistName}`}
              </Link>
            ) : (
              <Link to={en ? '/en/tickets' : '/conciertos'} className="text-accent font-semibold hover:underline">
                {en ? 'See upcoming concerts' : 'Ver próximos conciertos'}
              </Link>
            )}
          </span>
        )}
      </AlertDescription>
    </Alert>
  );
};

/**
 * Helper function to determine event status
 */
export const getEventStatus = (
  cancelled: boolean | null | undefined,
  rescheduled: boolean | null | undefined,
  eventDate: string | null | undefined
): EventStatusType => {
  if (cancelled) return 'cancelled';
  if (rescheduled) return 'rescheduled';
  
  // Check if event has passed (only for valid dates, not placeholder dates)
  if (eventDate && !eventDate.startsWith('9999')) {
    const eventDateTime = new Date(eventDate);
    const now = new Date();
    if (eventDateTime < now) return 'past';
  }
  
  return 'scheduled';
};
