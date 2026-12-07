import { countryName, countryToSlug } from "@/lib/listFilters";
import { Link, useLocation, useParams } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizeSearch } from "@/lib/searchUtils";
import { usePrefetch } from "@/hooks/usePrefetch";
import { useEffect, useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { detectLocaleFromPath, stripLocalePrefix } from "@/lib/i18nRoutes";

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Generates URL-friendly slug from name (accent-insensitive)
 */
const generateSlug = (name: string): string => {
  return normalizeSearch(name).replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');
};

/**
 * Maps genre subcategory names to their correct URL slugs
 * This ensures breadcrumb links match actual routes in /generos/:slug
 */
const GENRE_SLUG_MAP: Record<string, string> = {
  'Pop/Rock': 'pop-rock',
  'poprock': 'pop-rock',
  'Hard Rock/Metal': 'hard-rock-metal',
  'hardrockmetall': 'hard-rock-metal',
  'Dance/Electrónica': 'dance-electronica',
  'danceelectronica': 'dance-electronica',
  'Jazz/Blues': 'jazz-blues',
  'jazzblues': 'jazz-blues',
  'Hip-hop/R&B': 'hip-hop-rb',
  'hiphoprab': 'hip-hop-rb',
  'hiphopb': 'hip-hop-rb',
  'hip-hoprb': 'hip-hop-rb',
  'Indie/Alternativo': 'indie-alternativo',
  'indiealternativo': 'indie-alternativo',
  'Otros - Música': 'otros-musica',
  'otrosmusica': 'otros-musica',
  'otros-musica': 'otros-musica',
  'World': 'world',
  'Reggae': 'reggae',
  'Soul': 'soul',
  'Festival de Música': 'festival-de-musica',
  'festivaldemusica': 'festival-de-musica',
};

/**
 * Gets the correct genre slug for URL routing
 * Prioritizes the mapping table, falls back to slug generation
 */
const getGenreSlug = (genreName: string): string => {
  if (!genreName) return '';
  
  // Check direct mapping first
  if (GENRE_SLUG_MAP[genreName]) {
    return GENRE_SLUG_MAP[genreName];
  }
  
  // Check normalized version
  const normalized = generateSlug(genreName);
  if (GENRE_SLUG_MAP[normalized]) {
    return GENRE_SLUG_MAP[normalized];
  }
  
  // Fallback to generated slug
  return normalized;
};

/**
 * Transforms slug or raw text into elegant display text
 * Examples: 
 *   'heavy-metal' → 'Heavy Metal'
 *   'pop-rock' → 'Pop Rock'
 *   'hip-hop-rap' → 'Hip Hop Rap'
 *   'r-b' → 'R&B'
 */
const formatDisplayText = (text: string): string => {
  if (!text) return '';
  
  // Special cases mapping
  const specialCases: Record<string, string> = {
    'r-b': 'R&B',
    'r&b': 'R&B',
    'dj': 'DJ',
    'edm': 'EDM',
    'uk': 'UK',
    'usa': 'USA',
    'pop-rock': 'Pop/Rock',
    'poprock': 'Pop/Rock',
    'hip-hop': 'Hip Hop',
    'hiphop': 'Hip Hop',
  };
  
  const lowerText = text.toLowerCase();
  if (specialCases[lowerText]) {
    return specialCases[lowerText];
  }
  
  // Replace hyphens/underscores with spaces and capitalize each word
  return text
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map(word => {
      // Handle special abbreviations
      const lowerWord = word.toLowerCase();
      if (specialCases[lowerWord]) return specialCases[lowerWord];
      // Capitalize first letter
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
};

/**
 * Cleans up genre name for display
 */
const cleanGenreName = (genre: string): string => {
  if (!genre) return '';
  // Remove suffixes like " - España" or " Spain"
  const cleaned = genre.split(' - ')[0].split(' Spain')[0].trim();
  return formatDisplayText(cleaned);
};

/**
 * Cleans up city name for display
 */
const cleanCityName = (city: string): string => {
  if (!city) return '';
  return formatDisplayText(city);
};

const linkClass = "hover:text-foreground hover:underline transition-colors";

// Base URL for absolute schema.org URLs (must be absolute, never relative)
const SITE_URL = "https://feelomove.com";

// ============================================
// TYPES
// ============================================

export interface BreadcrumbItem {
  name: string;
  url?: string;
}

interface BreadcrumbsProps {
  /** Override automatic breadcrumb generation with custom items */
  items?: BreadcrumbItem[];
  /** Whether to inject JSON-LD (default: true) */
  injectJsonLd?: boolean;
}

// ============================================
// SCHEMA.ORG JSON-LD GENERATION
// ============================================

/**
 * Generates BreadcrumbList JSON-LD schema for SEO
 * Follows Google's structured data guidelines for breadcrumbs
 * CRITICAL: All items MUST include the 'item' field with ABSOLUTE URL (never relative)
 *
 * URL Construction Rules:
 * 1. Intermediate items: ${SITE_URL}${item.url.startsWith('/') ? item.url : '/' + item.url}
 * 2. Last item: window.location.origin + window.location.pathname
 * 3. All URLs cleaned: .split('?')[0].split('#')[0]
 * 4. Every item MUST have "item" property with absolute URL
 */
const generateBreadcrumbJsonLd = (items: BreadcrumbItem[], currentUrl: string) => {
  if (!items || items.length === 0) return null;

  const validItems = items.filter((item) => item.name && item.name.trim());
  if (validItems.length === 0) return null;

  // RULE 3: Clean current URL (remove query params and hash)
  const safeCurrentUrl = (currentUrl || SITE_URL)
    .split("?")[0]
    .split("#")[0];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: validItems.map((item, index, arr) => {
      const isLast = index === arr.length - 1;

      // RULE 1 & 2: Build absolute URL based on position
      let itemUrl: string;

      if (isLast) {
        // Last item: Use actual browser URL (origin + pathname)
        itemUrl = safeCurrentUrl;
      } else {
        // Intermediate items: Use SITE_URL + item.url (with leading slash)
        if (item.url) {
          itemUrl = `${SITE_URL}${item.url.startsWith("/") ? item.url : `/${item.url}`}`;
        } else {
          itemUrl = SITE_URL;
        }
      }

      // RULE 4: Return ListItem with mandatory "item" property
      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        // ✅ ALWAYS included, NEVER relative, ALWAYS absolute
        item: itemUrl,
      };
    }),
  };
};

/**
 * Injects BreadcrumbList JSON-LD into document head
 * Uses current browser URL to ensure last item always has valid absolute URL
 */
const useBreadcrumbJsonLd = (items: BreadcrumbItem[], enabled: boolean = true) => {
  const location = useLocation();

  useEffect(() => {
    if (!enabled || !items || items.length === 0) return;

    // Last item MUST be the actual browser URL (origin + pathname)
    const currentUrl = `${window.location.origin}${window.location.pathname}`;

    const scriptId = "breadcrumb-jsonld";

    // Remove existing script
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
    }

    // Create and inject new script with current URL
    const jsonLd = generateBreadcrumbJsonLd(items, currentUrl);
    if (jsonLd) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    // Cleanup on unmount
    return () => {
      const script = document.getElementById(scriptId);
      if (script) {
        script.remove();
      }
    };
  }, [items, enabled, location.pathname]);
};

// ============================================
// MAIN COMPONENT
// ============================================

const Breadcrumbs = ({ items: customItems, injectJsonLd = true }: BreadcrumbsProps) => {
  const location = useLocation();
  const params = useParams();
  const { prefetch } = usePrefetch();
  const { t, localePath, locale } = useLanguage();

  // Strip locale prefix for path parsing
  const barePath = stripLocalePrefix(location.pathname);
  const pathnames = barePath.split("/").filter((x) => x);

  // ============================================
  // PAGE TYPE DETECTION (support both singular and plural + EN segments)
  // ============================================
  
  const isConcertProductPage = pathnames[0] === "concierto" || pathnames[0] === "conciertos" || pathnames[0] === "tickets";
  const isFestivalProductPage = pathnames[0] === "festival" || pathnames[0] === "festivales" || pathnames[0] === "festivals";
  const isProductPage = isConcertProductPage || isFestivalProductPage;
  const productSlug = isProductPage ? params.slug : null;

  // ============================================
  // DATA FETCHING - Event Details
  // ============================================
  
  const { data: eventDetails } = useQuery({
    queryKey: ["event-breadcrumb-full", productSlug, isFestivalProductPage],
    queryFn: async () => {
      if (!productSlug) return null;
      
      // Use festival-specific view for festivals, concert-specific for concerts
      const viewName = isFestivalProductPage 
        ? "lovable_mv_event_product_page_festivales" 
        : "lovable_mv_event_product_page_conciertos";
      
      const { data, error } = await (supabase
        .from(viewName as any)
        .select(`
          event_name, 
          event_slug,
          primary_subcategory_name, 
          primary_category_name, 
          primary_attraction_name,
          primary_attraction_id,
          venue_city,
          event_type
        `) as any)
        .eq("event_slug", productSlug)
        .maybeSingle();
      
      if (error || !data) {
        // Fallback to generic view
        const { data: fallbackData } = await (supabase
          .from("lovable_mv_event_product_page" as any)
          .select(`
            event_name, 
            event_slug,
            primary_subcategory_name, 
            primary_category_name, 
            primary_attraction_name,
            primary_attraction_id,
            venue_city,
            event_type
          `) as any)
          .eq("event_slug", productSlug)
          .maybeSingle();
        return fallbackData;
      }
      return data;
    },
    enabled: !!productSlug,
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
  });

  // ============================================
  // DATA FETCHING - City Slug from Mapping
  // ============================================
  
  const venueCity = eventDetails?.venue_city;
  
  const { data: cityMapping } = useQuery({
    queryKey: ["city-mapping-breadcrumb", venueCity],
    queryFn: async () => {
      if (!venueCity) return null;
      
      // Search in city mapping table for the destination slug
      const { data } = await supabase
        .from("lite_tbl_city_mapping")
        .select("ticketmaster_city, liteapi_city")
        .ilike("ticketmaster_city", venueCity)
        .maybeSingle();
      
      if (data) {
        return {
          cityName: data.ticketmaster_city,
          citySlug: generateSlug(data.ticketmaster_city)
        };
      }
      
      // Fallback: check destinations cards view
      const { data: destData } = await supabase
        .from("mv_destinations_cards")
        .select("city_name, city_slug")
        .ilike("city_name", venueCity)
        .maybeSingle();
      
      if (destData) {
        return {
          cityName: destData.city_name,
          citySlug: destData.city_slug
        };
      }
      
      // Last resort: generate slug from venue city
      return {
        cityName: venueCity,
        citySlug: generateSlug(venueCity)
      };
    },
    enabled: !!venueCity && isProductPage,
    staleTime: 1000 * 60 * 30, // Cache for 30 minutes
  });

  // ============================================
  // DATA FETCHING - Artist event count (to avoid breadcrumb loops)
  // ============================================

  const primaryAttractionId = (eventDetails as any)?.primary_attraction_id as string | null | undefined;

  const { data: artistEventCount } = useQuery({
    queryKey: ["artist-event-count", primaryAttractionId],
    queryFn: async () => {
      if (!primaryAttractionId) return null;

      // mv_attractions provides aggregated counts for the artist
      const { data } = await supabase
        .from("mv_attractions")
        .select("event_count")
        .eq("attraction_id", primaryAttractionId)
        .maybeSingle();

      return (data as any)?.event_count ?? null;
    },
    enabled: isConcertProductPage && !!primaryAttractionId,
    staleTime: 1000 * 60 * 30,
  });

  // ============================================
  // DATA FETCHING - Artist Details (for artist pages)
  // ============================================
  
  // Support both :slug and :artistSlug route parameters
  const artistSlugRaw = pathnames[0] === "conciertos" && pathnames.length === 2 
    ? (params.slug || params.artistSlug) 
      ? decodeURIComponent(params.slug || params.artistSlug || "") 
      : null
    : null;
  const artistSlug = artistSlugRaw ? artistSlugRaw.toLowerCase().replace(/-+/g, '-') : null;
  
  const { data: artistData } = useQuery({
    queryKey: ["artist-breadcrumb", artistSlug],
    queryFn: async () => {
      if (!artistSlug) return null;
      
      const { data } = await supabase
        .from("mv_attractions")
        .select("attraction_name")
        .eq("attraction_slug", artistSlug)
        .maybeSingle();
      
      return data?.attraction_name || null;
    },
    enabled: !!artistSlug,
  });

  // ============================================
  // DATA FETCHING - Destination Details (for destination pages)
  // ============================================
  
  const destinoSlug = pathnames[0] === "destinos" && params.destino 
    ? decodeURIComponent(params.destino) 
    : null;
  
  const { data: destinoData } = useQuery({
    queryKey: ["destino-breadcrumb", destinoSlug],
    queryFn: async () => {
      if (!destinoSlug) return null;
      
      const { data } = await supabase
        .from("mv_destinations_cards")
        .select("*")
        .eq("city_slug", destinoSlug)
        .maybeSingle();
      
      return data ? { name: (data as any).city_name as string, country: ((data as any).country_code as string) || "ES" } : null;
    },
    enabled: !!destinoSlug,
  });

  // ============================================
  // DERIVED DATA
  // ============================================
  
  // Extract genre from event (prefer subcategory, fallback to category)
  const eventGenre = eventDetails?.primary_subcategory_name || eventDetails?.primary_category_name || null;
  const genreFromPath = params.genero ? decodeURIComponent(params.genero) : null;

  // ============================================
  // BREADCRUMB ITEMS BUILDER
  // ============================================
  
  const breadcrumbItems = useMemo((): BreadcrumbItem[] => {
    // If custom items provided, use those
    if (customItems && customItems.length > 0) {
      return customItems;
    }
    
    const items: BreadcrumbItem[] = [
      { name: locale === 'en' ? "Home" : "Inicio", url: localePath('/') }
    ];

    // ----------------------------------------
    // CONCERT PRODUCT PAGE (4 levels)
    // Inicio > Conciertos > Artista (link) > Ciudad
    // ----------------------------------------
    if (isConcertProductPage && eventDetails) {
      // Level 2: Conciertos / Tickets
      items.push({
        name: t("Conciertos"),
        url: localePath("/conciertos")
      });
      
      // Level 3: Artist (linked to profile)
      const artistName = (eventDetails as any).primary_attraction_name;
      if (artistName) {
        const artistSlug = generateSlug(artistName);

        // If the artist has only 1 upcoming event, the artist page force-redirects
        // back to the event detail for SEO; linking would create a UX loop.
        const shouldLinkToArtistPage = typeof artistEventCount === 'number' ? artistEventCount > 1 : true;
        items.push({
          name: artistName,
          url: shouldLinkToArtistPage ? localePath(`/conciertos/${artistSlug}`) : undefined,
        });
      }
      
      // Level 4: City (current page - no link)
      if (cityMapping || eventDetails.venue_city) {
        const cityName = cityMapping?.cityName || eventDetails.venue_city;
        items.push({
          name: cleanCityName(cityName)
        });
      }
      
      return items;
    }

    // ----------------------------------------
    // FESTIVAL PRODUCT PAGE (4 levels)
    // Inicio > Festivales > [Nombre del Festival] (link) > [Ciudad]
    // ----------------------------------------
    if (isFestivalProductPage && eventDetails) {
      // Level 2: Festivales / Festivals
      items.push({
        name: t("Festivales"),
        url: localePath("/festivales")
      });
      
      // Level 3: Festival Name (linked to festival profile)
      // CRITICAL SEO: Use plural route /festivales/ as canonical
      const festivalName = eventDetails.event_name || (eventDetails as any).primary_attraction_name;
      if (festivalName) {
        const festivalSlug = eventDetails.event_slug || generateSlug(festivalName);
        items.push({
          name: festivalName,
          url: localePath(`/festivales/${festivalSlug}`)
        });
      }
      
      // Level 4: City (current page - no link)
      if (cityMapping || eventDetails.venue_city) {
        const cityName = cityMapping?.cityName || eventDetails.venue_city;
        items.push({
          name: cleanCityName(cityName)
        });
      }
      
      return items;
    }

    // ----------------------------------------
    // GENRE PAGE
    // Inicio > Géneros > Nombre del Género
    // ----------------------------------------
    if (pathnames[0] === "generos" && genreFromPath) {
      items.push({ name: t("Géneros"), url: "/generos" });
      items.push({ name: formatDisplayText(genreFromPath) });
      return items;
    }
    
    // ----------------------------------------
    // MUSIC/GENRE PAGE (legacy)
    // ----------------------------------------
    if (pathnames[0] === "musica" && pathnames.length === 2) {
      items.push({ name: t("Géneros"), url: "/generos" });
      items.push({ name: formatDisplayText(pathnames[1]) });
      return items;
    }

    // ----------------------------------------
    // DESTINATION PAGE
    // ----------------------------------------
    if ((pathnames[0] === "destinos" || pathnames[0] === "destinations") && destinoSlug) {
      items.push({ name: t("Destinos"), url: localePath("/destinos") });
      if (destinoData?.country) {
        items.push({ name: t(countryName(destinoData.country, "es")), url: localePath(`/pais/${countryToSlug(destinoData.country)}`) });
      }
      const cityName = destinoData?.name || formatDisplayText(destinoSlug);
      items.push({ name: cityName });
      return items;
    }

    // ----------------------------------------
    // ARTIST PAGE
    // ----------------------------------------
    if ((pathnames[0] === "conciertos" || pathnames[0] === "tickets") && artistSlug) {
      items.push({ name: t("Artistas"), url: localePath("/artistas") });
      const artistName = artistData || formatDisplayText(artistSlug);
      items.push({ name: artistName });
      return items;
    }

    // ----------------------------------------
    // FESTIVAL DETAIL PAGE (from /festivales/:slug or /festivals/:slug)
    // ----------------------------------------
    if ((pathnames[0] === "festivales" || pathnames[0] === "festivals") && pathnames.length === 2) {
      items.push({ name: t("Festivales"), url: localePath("/festivales") });
      const decodedSlug = decodeURIComponent(pathnames[1]);
      const festivalName = formatDisplayText(decodedSlug.split('_')[0]);
      items.push({ name: festivalName });
      return items;
    }

    // ----------------------------------------
    // DEFAULT: Map pathnames to breadcrumb names
    // ----------------------------------------
    const breadcrumbNames: Record<string, string> = {
      about: t("Nosotros"),
      destinos: t("Destinos"),
      destinations: t("Destinos"),
      musica: t("Géneros"),
      generos: t("Géneros"),
      eventos: t("Eventos"),
      conciertos: t("Conciertos"),
      tickets: t("Conciertos"),
      festivales: t("Festivales"),
      festivals: t("Festivales"),
      artistas: t("Artistas"),
      artists: t("Artistas"),
      favoritos: t("Favoritos"),
      favorites: t("Favoritos"),
    };

    pathnames.forEach((name, index) => {
      const routeTo = `/${pathnames.slice(0, index + 1).join("/")}`;
      const isLast = index === pathnames.length - 1;
      const displayName = breadcrumbNames[name] || formatDisplayText(decodeURIComponent(name));
      
      items.push({
        name: displayName,
        url: isLast ? undefined : routeTo
      });
    });

    return items;
  }, [
    customItems, 
    isConcertProductPage, 
    isFestivalProductPage, 
    eventDetails, 
    eventGenre, 
    cityMapping,
    genreFromPath, 
    pathnames, 
    destinoSlug, 
    destinoData, 
    artistSlug, 
    artistData,
    artistEventCount,
    locale,
    t,
    localePath
  ]);

  // ============================================
  // INJECT JSON-LD FOR SEO
  // ============================================
  
  useBreadcrumbJsonLd(breadcrumbItems, injectJsonLd);

  // ============================================
  // RENDER
  // ============================================

  return (
    <nav className="overflow-x-auto scrollbar-hide -mx-4 px-4 mb-4 pb-1" aria-label="Breadcrumb">
      {/* 
        NOTE: Microdata removed intentionally. 
        Google structured data comes ONLY from JSON-LD (injected via useBreadcrumbJsonLd).
        This prevents "missing item field" errors when non-link breadcrumbs lack itemProp="item".
      */}
      <ol className="flex items-center text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
        {breadcrumbItems.map((item, index) => {
          const isFirst = index === 0;
          const isLast = index === breadcrumbItems.length - 1;
          
          return (
            <li 
              key={`${item.name}-${index}`} 
              className="flex items-center"
            >
              {/* Separator (not for first item) */}
              {!isFirst && (
                <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 mx-1 text-muted-foreground/60 flex-shrink-0" />
              )}
              
              {/* Home icon for first item */}
              {isFirst ? (
                <Link
                  to={item.url || "/"}
                  className="flex items-center hover:text-foreground transition-colors p-1 -m-1 rounded"
                  aria-label="Inicio"
                  onMouseEnter={() => prefetch("/")}
                >
                  <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </Link>
              ) : isLast || !item.url ? (
                // Last item or no URL: display as plain text (not a link)
                <span 
                  className="text-foreground font-semibold truncate max-w-[120px] sm:max-w-[200px] md:max-w-none" 
                  title={item.name}
                >
                  {item.name}
                </span>
              ) : (
                // Middle items: display as links
                <Link
                  to={item.url}
                  className={`${linkClass} truncate max-w-[80px] sm:max-w-[150px] md:max-w-none`}
                  onMouseEnter={() => item.url && prefetch(item.url)}
                >
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;

// ============================================
// EXPORTS
// ============================================

export { generateBreadcrumbJsonLd, formatDisplayText, cleanGenreName, cleanCityName, getGenreSlug, generateSlug };
export type { BreadcrumbItem as BreadcrumbItemType };
