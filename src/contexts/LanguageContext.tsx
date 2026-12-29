import { createContext, useContext, useEffect, useMemo, useState, useCallback, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  type Locale,
  detectLocaleFromPath,
  localePath as localePathFn,
  getAlternateUrl as getAlternateUrlFn,
} from '@/lib/i18nRoutes';
import { normalizeToSlug } from '@/lib/slugUtils';

// Cache version – bump when translations change in DB
const TRANSLATIONS_VERSION = '1.6.1';

/** Shape stored in context */
interface LanguageContextValue {
  locale: Locale;
  /** Translate a Spanish text to the active locale */
  t: (spanishText: string) => string;
  /** Build a locale-aware path from an ES canonical path */
  localePath: (esPath: string) => string;
  /** Translate a Spanish city name into a slug for the active locale */
  translateCitySlug: (cityNameES: string) => string;
  /** Get the alternate URL for hreflang */
  getAlternateUrl: (currentPath: string, targetLocale: Locale) => string;
  /** Format a date according to locale */
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string;
  /** Format a price according to locale */
  formatPrice: (amount: number, currency?: string) => string;
  /** Whether translations have loaded */
  isReady: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/** Synchronous fallback for critical UI strings – avoids FOUC on /en/ first render */
const CRITICAL_TRANSLATIONS = new Map<string, string>([
  // Navegación y compartir (2026-12-07)
  ['Ver más hoteles en', 'More hotels in'], // web estática 29/12
  ['Polonia', 'Poland'],
  ['Suecia', 'Sweden'],
  ['Italia', 'Italy'],
  ['República Checa', 'Czech Republic'],
  ['Volver', 'Back'],
  ['Menú', 'Menu'],
  ['Compartir', 'Share'],
  ['Copiar enlace', 'Copy link'],
  ['¡Enlace copiado!', 'Link copied!'],
  ['Email', 'Email'],
  ['Entradas y hoteles en feelomove+', 'Tickets and hotels on feelomove+'],
  ['Conciertos', 'Concerts'],
  ['Festivales', 'Festivals'],
  ['Destinos', 'Destinations'],
  ['Artistas', 'Artists'],
  ['Inspiración', 'Inspiration'],
  ['Entrada + hotel', 'Ticket + hotel'],
  ['Entrada desde', 'Ticket from'],
  ['Pack por persona', 'Package per person'],
  ['Pack más barato', 'Cheapest package'],
  ['/ noche', '/ night'],
  ['(2 entradas + habitación) ÷ 2', '(2 tickets + room) ÷ 2'],
  ['entradas + habitación', 'tickets + room'],
  ['noche · hab. doble', 'night · double room'],
  ['Añadir entradas', 'Add tickets'],
  ['Reservar', 'Book'],
  ['Más barato', 'Cheapest'],
  ['Más cerca', 'Closest'],
  ['Eliges aquí y pagas en Ticketmaster', 'Choose here, pay on Ticketmaster'],
  ['entrada', 'ticket'],
  ['entradas', 'tickets'],
  ['hotel', 'hotel'],
  ['Por persona', 'Per person'],
  ['Eventos con entradas a la venta y el hotel más barato cerca, con el precio total por persona.', 'Events with tickets on sale and the cheapest hotel nearby, with the total price per person.'],
  ['hasta', 'up to'],
  ['planes', 'options'],
  ['desde', 'from'],
  ['Precio total de entrada y hotel por persona', 'Total ticket and hotel price per person'],
  ['Precios orientativos actualizados a diario. El precio final se confirma en Ticketmaster y en la reserva del hotel.', 'Indicative prices updated daily. The final price is confirmed on Ticketmaster and when booking the hotel.'],
  ['Presupuesto por persona', 'Budget per person'],
  ['por persona', 'per person'],
  ['Hotel: 1 noche, habitación para 2', 'Hotel: 1 night, room for 2'],
  ['Hoteles', 'Hotels'],
  ['Buscar', 'Search'],
  ['Favoritos', 'Favorites'],
  ['Entradas', 'Tickets'],
  ['Comprar Entradas', 'Buy Tickets'],
  ['Encuentra Hoteles', 'Find Hotels'],
  ['Ver más', 'See more'],
  ['Eventos', 'Events'],
  ['Géneros Musicales', 'Music Genres'],
  ['Música', 'Music'],
  ['Inicio', 'Home'],
  ['Ver todos', 'View all'],
  ['Próximos eventos', 'Upcoming events'],
  ['Acerca de', 'About'],
  ['Política de Privacidad', 'Privacy Policy'],
  ['Términos de Uso', 'Terms of Use'],
  // Festivals page
  ['Festivales de Música en España y Europa', 'Music Festivals in Spain and Europe'],
  ['Entradas + hotel para los mejores festivales', 'Tickets + hotel for the best festivals'],
  ['Festivales en España y Europa', 'Festivals in Spain and Europe'],
  ['festivales disponibles', 'festivals available'],
  ['Buscar artista, festival...', 'Search artist, festival...'],
  ['Próximos festivales y eventos musicales destacados en España y Europa', 'Upcoming festivals and featured music events in Spain and Europe'],
  ['Descubre todos los festivales de música en España y Europa. Desde festivales de verano hasta eventos multi-día. Encuentra tu festival perfecto y reserva hotel cerca del recinto.', 'Discover all music festivals in Spain and Europe. From summer festivals to multi-day events. Find your perfect festival and book a hotel near the venue.'],
  ['Buscar festivales...', 'Search festivals...'],
  ['festival encontrado', 'festival found'],
  ['festivales encontrados', 'festivals found'],
  ['No se encontraron festivales', 'No festivals found'],
  ['Prueba ajustando los filtros o la búsqueda', 'Try adjusting the filters or search'],
  // Concerts page
  ['Conciertos en España y Europa', 'Concerts in Spain and Europe'],
  // Textos 'España y Europa' (mercados internacionales, 2026-12-07)
  ['Artistas destacados con conciertos y festivales en España y Europa', 'Featured artists with concerts and festivals in Spain and Europe'],
  ['Artistas en Gira por España y Europa', 'Artists on Tour in Spain and Europe'],
  ['Ciudades destacadas con eventos musicales en España y Europa', 'Featured cities with music events in Spain and Europe'],
  ['Conciertos en España y Europa', 'Concerts in Spain and Europe'],
  ['Descubre festivales de música en España y Europa', 'Discover music festivals in Spain and Europe'],
  ['Descubre todos los festivales y conciertos en España y Europa. Compra tus entradas y reserva tu hotel en el mismo lugar. Encuentra eventos de todos los géneros y ciudades.', 'Discover all festivals and concerts in Spain and Europe. Buy your tickets and book your hotel in the same place. Find events of all genres and cities.'],
  ['Destinos Musicales en España y Europa', 'Music Destinations in Spain and Europe'],
  ['Entradas para Conciertos y Festivales en España y Europa', 'Tickets for Concerts and Festivals in Spain and Europe'],
  ['Explora eventos musicales en las mejores ciudades de España y Europa.', 'Explore music events in the best cities in Spain and Europe.'],
  ['Explorar artistas con eventos en España y Europa', 'Explore artists with events in Spain and Europe'],
  ['FEELOMOVE+ es una plataforma que te permite descubrir los mejores conciertos y festivales en España y Europa, y reservar hoteles cercanos a los eventos en un solo lugar.', 'FEELOMOVE+ is a platform where you can discover the best concerts and festivals in Spain and Europe and book hotels near the venue, all in one place.'],
  ['La forma más inteligente de vivir la música en España y Europa', 'The smartest way to experience music in Spain and Europe'],
  ['Ver artistas con conciertos en España y Europa', 'See artists with concerts in Spain and Europe'],
  ['Ver todos los conciertos en España y Europa', 'See all concerts in Spain and Europe'],
  ['Ver todos los festivales de música en España y Europa', 'See all music festivals in Spain and Europe'],
  ['conciertos en España y Europa', 'concerts in Spain and Europe'],
  ['Entradas y hoteles para los mejores conciertos', 'Tickets and hotels for the best concerts'],
  ['conciertos disponibles', 'concerts available'],
  ['Buscar artista, ciudad...', 'Search artist, city...'],
  ['Próximos eventos y conciertos destacados en España y Europa', 'Upcoming events and featured concerts in Spain and Europe'],
  ['Descubre todos los conciertos en España y Europa. Desde rock y pop hasta indie y electrónica. Encuentra tu concierto perfecto y reserva hotel en la misma ciudad.', 'Discover all concerts in Spain and Europe. From rock and pop to indie and electronic. Find your perfect concert and book a hotel in the same city.'],
  ['Buscar conciertos...', 'Search concerts...'],
  ['No se encontraron conciertos', 'No concerts found'],
  ['Cargando más conciertos...', 'Loading more concerts...'],
  // Common filters
  ['Filtros', 'Filters'],
  ['Artista', 'Artist'],
  ['Ciudad', 'City'],
  ['Género', 'Genre'],
  ['Mes', 'Month'],
  ['Tipo', 'Type'],
  ['Todos', 'All'],
  ['Todos los artistas', 'All artists'],
  ['Todas las ciudades', 'All cities'],
  ['Todos los géneros', 'All genres'],
  ['Todos los meses', 'All months'],
  ['Solo VIP', 'VIP only'],
  ['Limpiar filtros', 'Clear filters'],
  ['Próximos', 'Upcoming'],
  ['Recientes', 'Recent'],
  ['Añadidos recientemente', 'Recently added'],
  // Cards
  ['VER ENTRADAS', 'VIEW TICKETS'],
  ['VER DETALLES', 'VIEW DETAILS'],
  ['Ver entradas', 'View tickets'],
  ['Ver detalles', 'View details'],
  ['FECHA', 'DATE'],
  ['Pendiente', 'TBC'],
  ['Por confirmar', 'To be confirmed'],
  ['A la venta', 'On sale'],
  ['PASADO', 'PAST'],
  ['Pronto', 'Soon'],
  ['artistas', 'artists'],
  ['Pasado', 'Past'],
  // Ticket status badges
  ['PRÓXIMAMENTE', 'COMING SOON'],
  ['AGOTADO', 'SOLD OUT'],
  ['CANCELADO', 'CANCELLED'],
  // Waitlist form
  ['Entradas agotadas', 'Tickets sold out'],
  ['Las entradas para este evento se han agotado. Déjanos tu email y te avisaremos si hay nuevas disponibilidades.', 'Tickets for this event are sold out. Leave your email and we will notify you if new availability opens up.'],
  ['Las entradas aún no están a la venta', 'Tickets are not yet on sale'],
  ['Venta desde el', 'On sale from'],
  ['La venta para esta fecha está cerrada', 'Sales for this date are closed'],
  ['Déjanos tu email y te avisaremos si vuelve a haber entradas.', 'Leave your email and we will notify you if tickets become available again.'],
  ['Hay otras fechas con entradas a la venta', 'Other dates with tickets on sale'],
  ['Ver entradas en', 'See tickets in'],
  ['Entradas desde', 'Tickets from'],
  ['Comprar entradas', 'Buy tickets'],
  // Confianza y ventajas
  ['Compra segura en', 'Secure checkout on'],
  ['Compra en Ticketmaster', 'Buy on Ticketmaster'],
  ['Pagas tus entradas directamente en la web de Ticketmaster.', 'You pay for your tickets directly on the Ticketmaster website.'],
  ['Hotel cerca del concierto', 'Hotel near the venue'],
  ['Eliges entre hoteles junto al recinto, con la distancia a la vista.', 'Choose from hotels next to the venue, with the distance shown.'],
  ['Precio total del plan', 'Total price for your trip'],
  ['Entradas y hotel sumados en un solo precio, también por persona.', 'Tickets and hotel added up in one price, also per person.'],
  ['Todo en un sitio', 'All in one place'],
  ['Fechas, entradas, hoteles y mapa del evento sin saltar entre webs.', 'Dates, tickets, hotels and the event map without jumping between sites.'],
  ['Por qué reservar con', 'Why book with'],
  // Listados móvil (fase 3)
  ['Ver entradas y fechas', 'See tickets and dates'],
  ['Todas', 'All'],
  ['Todos los países', 'All countries'],
  ['Conciertos en Países Bajos', 'Concerts in the Netherlands'],
  ['Conciertos en España', 'Concerts in Spain'],
  ['Ver todas', 'See all'],
  ['Ver país', 'See country'],
  ['Ver todos los conciertos', 'See all concerts'],
  ['Ciudades', 'Cities'],
  ['Ver festivales', 'See festivals'],
  ['Otros países', 'Other countries'],
  ['País', 'Country'],
  // Mobile navigation (fase 2)
  ['Navegación principal', 'Main navigation'],
  // Mobile event page (fase 1)
  ['Hotel desde', 'Hotel from'],
  ['Hotel', 'Hotel'],
  ['Secciones del evento', 'Event sections'],
  ['Guardar en favoritos', 'Save to favorites'],
  ['Evento cancelado', 'Event cancelled'],
  ['Añadir hotel', 'Add hotel'],
  ['Tu pack', 'Your pack'],
  ['Comprar entradas en Ticketmaster', 'Buy tickets on Ticketmaster'],
  ['Cada paso se abre en una pestaña nueva. Tu pack queda guardado aquí.', 'Each step opens in a new tab. Your pack stays saved here.'],
  // Mobile cart bar
  ['Desde', 'From'],
  ['Entradas', 'Tickets'],
  ['Ver hoteles', 'See hotels'],
  ['¡Pack completo! Entradas + Hotel', 'Pack complete! Tickets + Hotel'],
  ['Entrada', 'Ticket'],
  ['noches', 'nights'],
  ['Por persona', 'Per person'],
  ['persona', 'person'],
  ['personas', 'people'],
  ['Total', 'Total'],
  ['Reservar Entradas', 'Book tickets'],
  ['Reservar Hotel', 'Book hotel'],
  ['Más hoteles en el mapa', 'More hotels on the map'],
  ['Con entradas disponibles', 'Tickets available'],
  ['Solo eventos con precio', 'Only events with prices'],
  ['Déjanos tu email y te avisaremos cuando las entradas estén disponibles.', 'Leave your email and we will notify you when tickets become available.'],
  ['Este evento ha sido cancelado', 'This event has been cancelled'],
  ['Avísame cuando haya entradas', 'Notify me when tickets are available'],
  ['Tu email', 'Your email'],
  ['¡Te avisaremos!', 'We will notify you!'],
  ['Te hemos registrado correctamente. Recibirás un aviso cuando haya novedades.', 'You have been registered successfully. You will receive a notification when there are updates.'],
  ['Error al registrarte. Inténtalo de nuevo.', 'Error registering. Please try again.'],
  // Unavailable event layout
  ['Venta cerrada', 'Tickets unavailable'],
  ['Evento cancelado', 'Event cancelled'],
  ['Encuentra tu hotel', 'Find your hotel'],
  ['Próximamente dispondremos de hoteles para este evento.', 'Hotels for this event will be available soon.'],
  ['Las entradas para este evento se han agotado', 'Tickets for this event are sold out'],
  ['DISPONIBLE', 'AVAILABLE'],
  ['Ver otros conciertos de', 'See other concerts by'],
  ['Ver todos los conciertos de', 'See all concerts by'],
  // WaitlistForm v2
  ['Tu nombre', 'Your name'],
  ['Acepto recibir comunicaciones de Feelomove sobre este evento y otros similares. Puedes darte de baja cuando quieras.', 'I agree to receive communications from Feelomove about this event and similar ones. You can unsubscribe at any time.'],
  ['¡Apuntado! Te avisaremos cuando las entradas estén disponibles.', "Done! We'll let you know when tickets are available."],
  ['Algo ha fallado. Inténtalo de nuevo.', 'Something went wrong. Please try again.'],
  // Footer newsletter
  ['No te pierdas nada', "Don't miss a thing"],
  ['Conciertos, festivales y hoteles. Te avisamos de los mejores eventos cerca de ti.', "Concerts, festivals and hotels. We'll keep you posted on the best events near you."],
  ['Suscribirme', 'Subscribe'],
  ['Sin spam. Solo música. Puedes darte de baja cuando quieras.', 'No spam. Just music. Unsubscribe anytime.'],
  ['¡Estás dentro!', "You're in!"],
  ['Te avisaremos de los mejores eventos. ¡Nos vemos en el próximo concierto!', "We'll keep you posted on the best events. See you at the next concert!"],
]);

/** Map: spanish_text → english_text */
type TranslationMap = Map<string, string>;

function buildTranslationMap(rows: { spanish_text: string; english_text: string }[]): TranslationMap {
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.spanish_text, row.english_text);
  }
  return map;
}

const TRANSLATIONS_TTL_MS = 24 * 60 * 60 * 1000;
const translationsCacheKey = () => `tm_translations_cache_${TRANSLATIONS_VERSION}`;

type CachedTranslations = { t: number; rows: { spanish_text: string; english_text: string }[] };

function readCache(): CachedTranslations | null {
  try {
    const raw = localStorage.getItem(translationsCacheKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTranslations;
    if (!parsed?.t || !Array.isArray(parsed.rows) || Date.now() - parsed.t > TRANSLATIONS_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readCachedTranslations(): TranslationMap | undefined {
  const c = readCache();
  return c ? buildTranslationMap(c.rows) : undefined;
}

export function readCachedTranslationsTime(): number | undefined {
  return readCache()?.t;
}

export function writeCachedTranslations(rows: { spanish_text: string; english_text: string }[]) {
  try {
    localStorage.setItem(translationsCacheKey(), JSON.stringify({ t: Date.now(), rows }));
  } catch {
    // Sin espacio o navegación privada: seguimos sin caché
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const locale = detectLocaleFromPath(pathname);

  // Persist preference
  useEffect(() => {
    try {
      localStorage.setItem('preferredLanguage', locale);
    } catch {
      // SSR / private browsing – ignore
    }
  }, [locale]);

  // Load translations (only needed for EN; ES texts are hardcoded in components).
  // Solo se piden en inglés y se guardan 24 h en localStorage: antes se descargaba la tabla
  // entera en cada visita, también en español (~100 veces/min con bots).
  const { data: translationMap, isSuccess } = useQuery({
    queryKey: ['tm_translations', TRANSLATIONS_VERSION],
    enabled: locale === 'en',
    initialData: () => readCachedTranslations(),
    initialDataUpdatedAt: () => readCachedTranslationsTime(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tm_translations')
        .select('spanish_text, english_text');
      if (error) throw error;
      writeCachedTranslations(data ?? []);
      return buildTranslationMap(data ?? []);
    },
    staleTime: TRANSLATIONS_TTL_MS,
    gcTime: 48 * 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // ---- Memoised helpers ----

  const t = useCallback(
    (spanishText: string): string => {
      if (locale === 'es') return spanishText;
      // Supabase translations take priority when loaded
      if (translationMap) {
        return translationMap.get(spanishText) ?? CRITICAL_TRANSLATIONS.get(spanishText) ?? spanishText;
      }
      // Before Supabase loads, use synchronous critical fallback
      return CRITICAL_TRANSLATIONS.get(spanishText) ?? spanishText;
    },
    [locale, translationMap],
  );

  const lp = useCallback(
    (esPath: string) => localePathFn(esPath, locale),
    [locale],
  );

  const translateCitySlug = useCallback(
    (cityNameES: string): string => {
      if (locale === 'es' || !translationMap) return normalizeToSlug(cityNameES);
      const translated = translationMap.get(cityNameES);
      return normalizeToSlug(translated ?? cityNameES);
    },
    [locale, translationMap],
  );

  const getAlt = useCallback(
    (currentPath: string, targetLocale: Locale) => getAlternateUrlFn(currentPath, targetLocale),
    [],
  );

  const formatDate = useCallback(
    (date: Date | string, options?: Intl.DateTimeFormatOptions): string => {
      const d = typeof date === 'string' ? new Date(date) : date;
      const defaults: Intl.DateTimeFormatOptions = {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      };
      return new Intl.DateTimeFormat(
        locale === 'es' ? 'es-ES' : 'en-US',
        options ?? defaults,
      ).format(d);
    },
    [locale],
  );

  const formatPrice = useCallback(
    (amount: number, currency = 'EUR'): string =>
      new Intl.NumberFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(amount),
    [locale],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      t,
      localePath: lp,
      translateCitySlug,
      getAlternateUrl: getAlt,
      formatDate,
      formatPrice,
      isReady: locale === 'es' || isSuccess,
    }),
    [locale, t, lp, translateCitySlug, getAlt, formatDate, formatPrice, isSuccess],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * Hook to consume the i18n context.
 * Must be used inside <LanguageProvider>.
 */
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
