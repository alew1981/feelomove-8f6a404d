import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * CRITICAL SEO HOOK: Injects meta tags INSTANTLY from URL slug before Supabase data loads.
 * This prevents Google from seeing duplicate/empty meta tags on SPA pages.
 * 
 * Strategy:
 * IMPORTANT (2026-02): To avoid duplicated tags in Google Search Console,
 * this hook MUST NOT create <meta> or <link rel="canonical"> elements directly.
 * All SEO tags are generated via react-helmet-async in SEOHead.tsx.
 *
 * We keep ONLY an instant document.title update (single node) for fast feedback
 * while route-level components fetch data and render <SEOHead />.
 */

// Spanish month names for date extraction
const SPANISH_MONTHS: Record<string, string> = {
  'enero': '01', 'febrero': '02', 'marzo': '03', 'abril': '04',
  'mayo': '05', 'junio': '06', 'julio': '07', 'agosto': '08',
  'septiembre': '09', 'octubre': '10', 'noviembre': '11', 'diciembre': '12'
};

// Capitalize first letter of each word
const toTitleCase = (str: string): string => {
  return str
    .split(/[\s-]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

interface ParsedSlug {
  artistName: string;
  cityName: string;
  year: string;
  month: string;
  isFestival: boolean;
}

/**
 * Parse event slug to extract artist, city, and date
 * Slug format: artista-ciudad-mes-año or festival-name-ciudad-mes-año
 */
const parseEventSlug = (slug: string, isFestival: boolean): ParsedSlug => {
  const parts = slug.split('-');
  
  // Find year (4 digits at end)
  const yearIndex = parts.findIndex(p => /^20\d{2}$/.test(p));
  const year = yearIndex !== -1 ? parts[yearIndex] : new Date().getFullYear().toString();
  
  // Find month (Spanish month name before year)
  const monthIndex = parts.findIndex(p => SPANISH_MONTHS[p.toLowerCase()]);
  const month = monthIndex !== -1 ? parts[monthIndex] : '';
  
  // City is usually before month, artist/festival name is everything before city
  // Typical: bad-bunny-madrid-mayo-2026
  let artistEndIndex = parts.length;
  
  // Find where the location/date info starts (usually Spanish city names)
  const commonCities = ['madrid', 'barcelona', 'sevilla', 'valencia', 'bilbao', 'malaga', 
    'zaragoza', 'murcia', 'palma', 'granada', 'alicante', 'cordoba', 'santiago', 'pamplona',
    'san-sebastian', 'donostia', 'santander', 'gijon', 'vigo', 'cadiz', 'ibiza', 'tenerife',
    'las-palmas', 'a-coruna', 'benidorm', 'marbella', 'tarragona', 'lleida', 'girona'];
  
  const cityIndex = parts.findIndex(p => commonCities.includes(p.toLowerCase()));
  
  if (cityIndex !== -1) {
    artistEndIndex = cityIndex;
  } else if (monthIndex !== -1) {
    artistEndIndex = monthIndex;
  } else if (yearIndex !== -1) {
    artistEndIndex = yearIndex;
  }
  
  const artistName = toTitleCase(parts.slice(0, artistEndIndex).join(' '));
  const cityName = cityIndex !== -1 ? toTitleCase(parts[cityIndex]) : 'España';
  
  return {
    artistName,
    cityName,
    year,
    month: month ? toTitleCase(month) : '',
    isFestival
  };
};

/**
 * Generate SEO title based on page type and parsed slug
 */
const generateSEOTitle = (parsed: ParsedSlug): string => {
  const { artistName, cityName, year, month, isFestival } = parsed;
  const dateShort = month ? `${month} ${year}` : year;

  if (isFestival) {
    return `Entradas ${artistName} ${year} — ${cityName} | FEELOMOVE+`;
  }

  // Concert: "Entradas Artista Ciudad — May 2026 | FEELOMOVE+"
  return `Entradas ${artistName} ${cityName} — ${dateShort} | FEELOMOVE+`;
};

/**
 * Generate SEO description based on page type
 */
const generateSEODescription = (parsed: ParsedSlug): string => {
  const { artistName, cityName, year, month, isFestival } = parsed;
  const dateShort = month ? `${month} de ${year}` : year;

  if (isFestival) {
    return `Compra entradas para ${artistName} ${year} en ${cityName}. Hoteles cerca del recinto incluidos. ¡Reserva tu pack festival completo!`;
  }

  return `Compra entradas para ${artistName} en ${cityName} en ${dateShort}. Hoteles cerca del venue incluidos. ¡Reserva tu pack completo!`;
};

/**
 * Generate artist page SEO
 */
const generateArtistSEO = (artistSlug: string): { title: string; description: string } => {
  const artistName = toTitleCase(artistSlug.replace(/-/g, ' '));
  const year = new Date().getFullYear();
  
  return {
    title: `${artistName}: Conciertos, Gira y Entradas ${year} | FEELOMOVE+`,
    description: `Consulta todas las fechas confirmadas de la gira de ${artistName}. Información actualizada de conciertos y venta de entradas oficial.`
  };
};

/**
 * Main hook - call this on route pages to instantly inject SEO tags
 * This runs BEFORE React Helmet and BEFORE Supabase data loads
 */
export const useInstantSEO = () => {
  const location = useLocation();
  
  // useLayoutEffect runs synchronously before browser paint
  useLayoutEffect(() => {
    const pathname = location.pathname;
    const cleanPath = pathname.split('?')[0].split('#')[0];
    
    // Detect EN locale from path
    const isEN = cleanPath.startsWith('/en/') || cleanPath === '/en';
    
    let title = 'FEELOMOVE+ | Entradas Conciertos y Festivales España y Europa';
    
    // EN routes: strip /en/ prefix then match
    const effectivePath = isEN ? cleanPath.replace(/^\/en\/?/, '/') : cleanPath;
    
    // Concert detail page: /concierto/:slug, /conciertos/:slug, or /en/tickets/:slug
    if (effectivePath.startsWith('/concierto/') || effectivePath.startsWith('/conciertos/') || effectivePath.startsWith('/tickets/')) {
      const slug = effectivePath.replace(/^\/(concierto|conciertos|tickets)\//, '');
      if (slug) {
        const parsed = parseEventSlug(slug, false);
        if (isEN) {
          const dateShortEN = parsed.month ? `${parsed.month} ${parsed.year}` : parsed.year;
          title = `${parsed.artistName} ${parsed.cityName} Tickets — ${dateShortEN} | FEELOMOVE+`;
        } else {
          title = generateSEOTitle(parsed);
        }
      }
    }
    
    // Festival detail page: /festival/:slug, /festivales/:slug, or /en/festivals/:slug
    else if (effectivePath.startsWith('/festival/') || effectivePath.startsWith('/festivales/') || effectivePath.startsWith('/festivals/')) {
      const slug = effectivePath.replace(/^\/(festival|festivales|festivals)\//, '');
      if (slug) {
        const parsed = parseEventSlug(slug, true);
        if (isEN) {
          title = `${parsed.artistName} ${parsed.year} - Tickets & Hotel | FEELOMOVE+`;
        } else {
          title = generateSEOTitle(parsed);
        }
      }
    }
    
    // Artist/tickets listing page
    else if ((effectivePath.startsWith('/conciertos/') || effectivePath.startsWith('/tickets/')) && effectivePath !== '/conciertos' && effectivePath !== '/tickets') {
      const artistSlug = effectivePath.replace(/^\/(conciertos|tickets)\//, '');
      if (artistSlug) {
        const seo = generateArtistSEO(artistSlug);
        if (isEN) {
          const artistName = toTitleCase(artistSlug.replace(/-/g, ' '));
          const year = new Date().getFullYear();
          title = `${artistName}: Concerts, Tour & Tickets ${year} | FEELOMOVE+`;
        } else {
          title = seo.title;
        }
      }
    }
    
    // Destination page: /destinos/:city or /en/destinations/:city
    else if ((effectivePath.startsWith('/destinos/') || effectivePath.startsWith('/destinations/')) && effectivePath !== '/destinos' && effectivePath !== '/destinations') {
      const citySlug = effectivePath.replace(/^\/(destinos|destinations)\//, '');
      if (citySlug) {
        const cityName = toTitleCase(citySlug.replace(/-/g, ' '));
        const year = new Date().getFullYear();
        title = isEN
          ? `Concerts in ${cityName} ${year} | FEELOMOVE+`
          : `Conciertos en ${cityName} ${year} | FEELOMOVE+`;
      }
    }
    
    // IMPORTANT: Only update <title>. Do NOT write meta/canonical here.
    document.title = title;
    
  }, [location.pathname]);
};
export default useInstantSEO;
