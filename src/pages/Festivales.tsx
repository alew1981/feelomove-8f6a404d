import { Link } from "react-router-dom";
import { SEASON } from "@/lib/season";
import { cleanFestivalName } from "@/lib/festivalName";
import { isNonConcert } from "@/lib/nonConcert";
import { isEventAvailableForSale } from "@/components/AvailableToggle";
import ListFilters, { countCountries } from "@/components/ListFilters";
import { useListFilters } from "@/hooks/useListFilters";
import { countryOfEvent, matchesListFilters, monthOptions, uniqueSorted, type ListAccessors } from "@/lib/listFilters";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Breadcrumbs from "@/components/Breadcrumbs";
import Footer from "@/components/Footer";
import PageHero from "@/components/PageHero";
import { SEOHead } from "@/components/SEOHead";
import { FestivalCardSkeleton } from "@/components/ui/skeleton-loader";
import FestivalCard from "@/components/FestivalCard";
import ParentFestivalCard from "@/components/ParentFestivalCard";
import FestivalListCard, { FestivalListCardSkeleton } from "@/components/FestivalListCard";
import { FestivalProductPage } from "@/types/events.types";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";


// Interface for normalized festival event with corrected names
interface NormalizedFestival extends FestivalProductPage {
  festival_nombre: string;  // Always the festival brand
  artista_nombre: string | null;  // Artist if it's a day entry
  tipo_producto: 'ABONO / GENERAL' | 'ENTRADA DE DÍA';
}

// Interface for grouped parent festivals - uses primary_attraction as festival identity
interface ParentFestival {
  primary_attraction_id: string;
  festival_nombre: string;
  venue_city: string;
  event_count: number;
  events: NormalizedFestival[];
  abonos: NormalizedFestival[];  // Festival passes, parking, services
  entradas_dia: NormalizedFestival[];  // Individual artist entries
  image_large_url: string;
  min_start_date: string;
  max_end_date: string;
  total_artists: number;
  // On sale date for "coming soon" badge
  earliest_on_sale_date?: string | null;
  // SEO: Real event slug for linking (abono slug preferred, fallback to first event)
  canonical_slug: string;
}

// Interface for consolidated artist entries (same artist + date = same concert with different prices)
interface ConsolidatedArtistEntry {
  artista_nombre: string;
  festival_nombre: string;
  event_date: string;
  events: NormalizedFestival[];  // All price options for this concert
  image_large_url: string;
  venue_city: string;
  venue_name: string;
  min_price: number | null;
  max_price: number | null;
}

// Keywords that identify a festival name (case-insensitive)
const FESTIVAL_KEYWORDS = [
  'Festival', 'Concert Music', 'Starlite', 'Fest', 'Sonar', 'Primavera', 
  'BBK Live', 'Mad Cool', 'Arenal', 'Medusa', 'Weekend', 'Viña Rock',
  'Cruïlla', 'Rototom', 'Monegros', 'FIB', 'Low Festival', 'Dreambeach',
  'A Summer Story', 'Reggaeton Beach', 'Abono'
];

// Helper to check if a string contains festival keywords
const containsFestivalKeyword = (name: string | null | undefined): boolean => {
  if (!name) return false;
  const lowerName = name.toLowerCase();
  return FESTIVAL_KEYWORDS.some(keyword => 
    lowerName.includes(keyword.toLowerCase())
  );
};

// Helper to extract clean artist name from event_name
// e.g., "Lola Índigo - Concert Music Festival" → "Lola Índigo"
const extractArtistFromEventName = (eventName: string, festivalName: string): string => {
  if (!eventName || !festivalName) return eventName;
  
  // Common separators: " - ", " en ", " at "
  const separators = [' - ', ' – ', ' — ', ' en ', ' at '];
  
  for (const sep of separators) {
    if (eventName.includes(sep)) {
      const parts = eventName.split(sep);
      // Find the part that's NOT the festival name
      for (const part of parts) {
        const trimmedPart = part.trim();
        if (!containsFestivalKeyword(trimmedPart) && 
            trimmedPart.toLowerCase() !== festivalName.toLowerCase()) {
          return trimmedPart;
        }
      }
    }
  }
  
  // Try removing the festival name directly
  const festivalLower = festivalName.toLowerCase();
  const eventLower = eventName.toLowerCase();
  if (eventLower.includes(festivalLower)) {
    const cleaned = eventName
      .replace(new RegExp(festivalName, 'gi'), '')
      .replace(/[-–—]/g, '')
      .trim();
    if (cleaned && cleaned.length > 2) return cleaned;
  }
  
  return eventName;
};

/** Fecha de inicio real (la vista trae start_date / event_date; festival_start_date puede no venir) */
const startOf = (x: { festival_start_date?: string | null; start_date?: string | null; event_date?: string | null }) =>
  x.festival_start_date || x.start_date || x.event_date || "9999-12-31";
const timeOf = (d: string) => {
  const t = new Date(d).getTime();
  return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER;
};

// Normalize festival data: apply forced re-mapping logic
const normalizeFestival = (festival: FestivalProductPage): NormalizedFestival => {
  const primaryName = festival.primary_attraction_name || '';
  const secondaryName = festival.secondary_attraction_name || '';
  const eventName = festival.event_name || '';
  const venueName = festival.venue_name || '';
  
  // Step 1: Find the festival name from ALL possible fields
  // Priority: Check primary, secondary, venue_name, event_name
  let festival_nombre: string = '';
  let artista_nombre: string | null = null;
  
  const primaryIsFestival = containsFestivalKeyword(primaryName);
  const secondaryIsFestival = containsFestivalKeyword(secondaryName);
  // "Site du festival" o "Festivalpark Werchter" son recintos genéricos, no el nombre del festival
  const genericVenue = /^(site du festival|festival ?(park|grounds?|site|terrein|gelände|gelaende)\b|festivalpark\b)/iu.test(venueName.trim());
  const venueIsFestival = !genericVenue && containsFestivalKeyword(venueName);
  const eventIsFestival = containsFestivalKeyword(eventName);
  
  // Case 1: Secondary is festival, Primary is artist (INVERTED DATA)
  // e.g., primary="Lola Indigo", secondary="Concert Music Festival"
  if (secondaryIsFestival && !primaryIsFestival) {
    festival_nombre = secondaryName;
    artista_nombre = primaryName || null;
  }
  // Case 2: Venue name is the festival (common pattern)
  // e.g., venue_name="Concert Music Festival", primary="Lola Indigo"
  else if (venueIsFestival && !primaryIsFestival && !secondaryIsFestival) {
    festival_nombre = venueName;
    artista_nombre = primaryName || secondaryName || null;
  }
  // Case 3: Event name contains festival but primary is artist
  // e.g., event_name="Lola Índigo - Concert Music Festival", primary="Lola Indigo"
  else if (eventIsFestival && !primaryIsFestival) {
    // El tramo del nombre (separado por " - ", " – ", " | ") que contiene la palabra clave es el festival
    // ("Matinée Easter Weekend - Pervert" → festival "Matinée Easter Weekend", artista "Pervert")
    const segments = cleanFestivalName(eventName).split(/\s+[-–—|]\s+/).map((x) => x.trim()).filter(Boolean);
    // Si el primer tramo lleva el año ("Pinkpop 2027 | GROUP TICKETS WEEKEND"), el festival es ese tramo
    const kwSeg = segments.find((x) => containsFestivalKeyword(x));
    const kwSegIsTicketType = Boolean(kwSeg && kwSeg !== segments[0] && /ticket|camping|parking|pass|group|abono|bus\b/iu.test(kwSeg));
    const festSeg = kwSegIsTicketType && /\b20\d\d\b/.test(segments[0] || "") ? segments[0] : kwSeg;
    if (festSeg) {
      festival_nombre = festSeg;
      const rest = segments.filter((x) => x !== festSeg).join(" - ");
      artista_nombre = primaryName || rest || null;
    }
    // Extract festival from event_name
    const eventLower = eventName.toLowerCase();
    for (const keyword of FESTIVAL_KEYWORDS) {
      if (festival_nombre) break;
      if (eventLower.includes(keyword.toLowerCase())) {
        // Find the full festival name in event_name
        const keywordIndex = eventLower.indexOf(keyword.toLowerCase());
        // Get text from keyword to end or separator
        const afterKeyword = eventName.substring(keywordIndex);
        const endMatch = afterKeyword.match(/^[^-–—\n]+/);
        festival_nombre = endMatch ? endMatch[0].trim() : eventName;
        artista_nombre = primaryName || null;
        break;
      }
    }
    if (!festival_nombre) {
      festival_nombre = eventName;
    }
  }
  // Case 4: Normal case - primary is festival
  else if (primaryIsFestival) {
    festival_nombre = primaryName;
    artista_nombre = secondaryName && secondaryName !== primaryName ? secondaryName : null;
  }
  // Case 5: Fallback - use event_name as festival
  else {
    festival_nombre = primaryName || eventName;
    artista_nombre = secondaryName && secondaryName !== primaryName ? secondaryName : null;
  }
  
  // Step 2: Clean up artist name from event_name if needed
  if (artista_nombre && festival_nombre) {
    artista_nombre = extractArtistFromEventName(artista_nombre, festival_nombre);
  }
  
  // Step 3: Classify tipo_producto based on event_name content
  let tipo_producto: 'ABONO / GENERAL' | 'ENTRADA DE DÍA';
  
  const eventNameLower = eventName.toLowerCase();
  const isAbonoByName = eventNameLower.includes('abono') || 
                        eventNameLower.includes('pase') ||
                        eventNameLower.includes('pass') ||
                        eventNameLower.includes('parking') ||
                        eventNameLower.includes('camping');
  
  // If event_name only contains festival name (no artist) → ABONO
  // If event_name contains an artist name → ENTRADA DE DÍA
  if (isAbonoByName || !artista_nombre) {
    tipo_producto = 'ABONO / GENERAL';
  } else {
    tipo_producto = 'ENTRADA DE DÍA';
  }
  
  // Also check the flags from the database
  if (festival.has_festival_pass && !artista_nombre) {
    tipo_producto = 'ABONO / GENERAL';
  }
  if (festival.has_daily_tickets && artista_nombre) {
    tipo_producto = 'ENTRADA DE DÍA';
  }
  
  festival_nombre = cleanFestivalName(festival_nombre);

  return {
    ...festival,
    festival_nombre,
    artista_nombre,
    tipo_producto
  };
};

const Festivales = () => {
  const { t, locale } = useTranslation();
  const filters = useListFilters({ defaultCountry: "ES", defaultSort: "date-asc" });
  const f = filters.values;

  // Fetch festivals using the new dedicated festivals view
  const { data: festivals, isLoading } = useQuery({
    queryKey: ["festivales-list"],
    queryFn: async () => {
      const { data, error } = await (supabase
        .from("lovable_mv_event_product_page_festivales" as any)
        .select("*") as any)
        .order("start_date", { ascending: true });
      
      if (error) throw error;
      // Fuera acampadas, palcos y demás suplementos que no son un festival
      return ((data || []) as FestivalProductPage[]).filter((x: any) => !isNonConcert(x.event_name || x.name));
    }
  });

  // Normalize and group festivals
  const groupedFestivals = useMemo(() => {
    if (!festivals) return { parentFestivals: [] as ParentFestival[], standaloneFestivals: [] as NormalizedFestival[] };
    
    // Filter out past events, transport/service events, and normalize all festivals
    const validFestivals = festivals.filter(fest => {
      // Exclude transport/service events - they are shown within their parent festival
      if (fest.is_transport === true) return false;
      // Solo con entradas disponibles (precio y no agotado)
      if (f.available && !isEventAvailableForSale(fest as any)) return false;
      
      const dateStr = startOf(fest as any);
      if (!dateStr || dateStr.startsWith('9999')) return true; // Keep TBC dates
      return new Date(dateStr) >= new Date();
    }).map(normalizeFestival);
    
    // Group by festival_nombre + venue_city (to separate same festival in different cities)
    const festivalMap = new Map<string, NormalizedFestival[]>();
    
    validFestivals.forEach(festival => {
      // Create a composite key: festival name + city for proper grouping
      const key = `${festival.festival_nombre}___${festival.venue_city || 'unknown'}`;
      const existing = festivalMap.get(key) || [];
      existing.push(festival);
      festivalMap.set(key, existing);
    });
    
    const parentFestivals: ParentFestival[] = [];
    const standalone: NormalizedFestival[] = [];
    
    festivalMap.forEach((events, mapKey) => {
      // Extract actual festival name from composite key (name___city)
      const festivalName = mapKey.split('___')[0];
      // Separate by tipo_producto
      const abonos = events.filter(e => e.tipo_producto === 'ABONO / GENERAL');
      const entradasDia = events.filter(e => e.tipo_producto === 'ENTRADA DE DÍA');
      
      // Consolidate artists: group entries with same artista_nombre + event_date
      const consolidatedEntradasDia: NormalizedFestival[] = [];
      const artistDateMap = new Map<string, NormalizedFestival[]>();
      
      entradasDia.forEach(entry => {
        const key = `${entry.artista_nombre || ''}_${entry.event_date}`;
        const existing = artistDateMap.get(key) || [];
        existing.push(entry);
        artistDateMap.set(key, existing);
      });
      
      // Take only the first entry for each artist+date combination (others are price options)
      artistDateMap.forEach((entries) => {
        if (entries.length > 0) {
          // Sort by price to get the cheapest option first
          entries.sort((a, b) => (a.price_min_incl_fees || 0) - (b.price_min_incl_fees || 0));
          consolidatedEntradasDia.push(entries[0]);
        }
      });
      
      // If festival has multiple events (abonos OR day entries), it's a parent festival
      if (events.length > 1 || entradasDia.length > 0) {
        const firstEvent = abonos[0] || events[0];
        
        // Find min/max dates, excluding placeholder dates
        const validDates = events.filter(e => {
          const d = startOf(e as any);
          return d && !d.startsWith('9999');
        });
        
        const minDate = validDates.length > 0 
          ? validDates.reduce((min, e) => {
              const d = startOf(e as any);
              return d < min ? d : min;
            }, startOf(validDates[0] as any))
          : '9999-12-31';
          
        const maxDate = validDates.length > 0
          ? validDates.reduce((max, e) => {
              const d = e.festival_end_date || (e as any).end_date || e.event_date || '';
              return d > max ? d : max;
            }, validDates[0].festival_end_date || (validDates[0] as any).end_date || validDates[0].event_date || '')
          : '9999-12-31';
        
        // Count unique artists across all events
        const allArtists = events.flatMap(e => e.festival_lineup_artists || []);
        const artistFromEntries = consolidatedEntradasDia.map(e => e.artista_nombre).filter(Boolean);
        const uniqueArtists = [...new Set([...allArtists, ...artistFromEntries])];
        
        // Find earliest on_sale_date for "coming soon" badge
        const onSaleDates = events
          .map(e => e.on_sale_date)
          .filter(d => d && !d.startsWith('9999'))
          .sort();
        const earliestOnSaleDate = onSaleDates.length > 0 ? onSaleDates[0] : null;
        
        // SEO: Use abono slug as canonical (represents whole festival), fallback to first event
        const canonicalSlug = (abonos[0] || events[0]).event_slug;
        
        parentFestivals.push({
          primary_attraction_id: firstEvent.primary_attraction_id,
          festival_nombre: festivalName,
          venue_city: firstEvent.venue_city,
          event_count: abonos.length + consolidatedEntradasDia.length,
          events,
          abonos,
          entradas_dia: consolidatedEntradasDia,
          image_large_url: firstEvent.image_large_url,
          min_start_date: minDate,
          max_end_date: maxDate,
          total_artists: uniqueArtists.length,
          earliest_on_sale_date: earliestOnSaleDate,
          canonical_slug: canonicalSlug,
        });
      } else {
        // Single event standalone festival
        standalone.push(...events);
      }
    });
    
    return { parentFestivals, standaloneFestivals: standalone };
  }, [festivals, f.available]);

  // Opciones de filtro (ciudades, géneros y artistas del país elegido)
  const inCountry = useMemo(
    () => (festivals || []).filter((x: any) => !x.is_transport && (f.country === "all" || countryOfEvent(x) === f.country)),
    [festivals, f.country],
  );
  const countries = useMemo(() => countCountries((festivals || []).filter((x: any) => !x.is_transport).map(countryOfEvent)), [festivals]);
  const cities = useMemo(() => uniqueSorted(inCountry.map((x: any) => x.venue_city)), [inCountry]);
  const genres = useMemo(() => uniqueSorted(inCountry.map((x: any) => x.primary_subcategory_name)), [inCountry]);
  const artists = useMemo(() => uniqueSorted(inCountry.flatMap((x: any) => x.festival_lineup_artists || x.lineup_artists || [])), [inCountry]);
  const months = useMemo(() => monthOptions(inCountry.map((x: any) => x.festival_start_date || x.start_date || x.event_date), locale), [inCountry, locale]);

  // Filter parent festivals and standalone festivals
  const filteredData = useMemo(() => {
    const { parentFestivals, standaloneFestivals } = groupedFestivals;
    
    // Filter function for individual festivals
    const accessors: ListAccessors<any> = {
      text: (x) => [x.event_name, x.venue_city, x.venue_name, x.secondary_attraction_name, ...(x.festival_lineup_artists || [])],
      country: countryOfEvent,
      city: (x) => x.venue_city,
      genre: (x) => x.primary_subcategory_name,
      artists: (x) => x.festival_lineup_artists || [],
      date: (x) => startOf(x),
    };
    const matchesFestival = (festival: FestivalProductPage) => matchesListFilters(festival, { ...f, available: false }, accessors);

    // Filter standalone festivals
    const filteredStandalone = standaloneFestivals.filter(matchesFestival);
    
    // Filter parent festivals (keep if any child matches)
    const filteredParents = parentFestivals.filter(parent => 
      parent.events.some(matchesFestival)
    ).map(parent => ({
      ...parent,
      events: parent.events.filter(matchesFestival)
    }));
    
    // Sort
    if (f.sort === "recent") {
      // Recién añadidos: event_id numérico mayor primero; a igualdad, por fecha
      const idNum = (id: string) => (/^\d+$/.test(String(id)) ? Number(id) : 0);
      filteredStandalone.sort((a, b) => idNum(b.event_id) - idNum(a.event_id) || timeOf(startOf(a)) - timeOf(startOf(b)));
      filteredParents.sort((a, b) => {
        const aMaxId = Math.max(...a.events.map(e => idNum(e.event_id)));
        const bMaxId = Math.max(...b.events.map(e => idNum(e.event_id)));
        return bMaxId - aMaxId || timeOf(a.min_start_date) - timeOf(b.min_start_date);
      });
    } else {
      filteredStandalone.sort((a, b) => timeOf(startOf(a)) - timeOf(startOf(b)));
      filteredParents.sort((a, b) => timeOf(a.min_start_date) - timeOf(b.min_start_date));
    }
    
    return { parentFestivals: filteredParents, standaloneFestivals: filteredStandalone };
  }, [groupedFestivals, f]);

  // Grupos y festivales sueltos en UNA sola lista ordenada (antes salían primero todos los grupos)
  const mergedItems = useMemo(() => {
    const idNum = (id: string) => (/^\d+$/.test(String(id)) ? Number(id) : 0);
    const items = [
      ...filteredData.parentFestivals.map((p) => ({
        kind: "parent" as const, key: `p-${p.festival_nombre}-${p.venue_city}`, item: p,
        t: timeOf(p.min_start_date), id: Math.max(...p.events.map((e) => idNum(e.event_id))),
      })),
      ...filteredData.standaloneFestivals.map((x) => ({
        kind: "single" as const, key: `s-${x.event_id}`, item: x,
        t: timeOf(startOf(x)), id: idNum(x.event_id),
      })),
    ];
    if (f.sort === "recent") items.sort((a, b) => b.id - a.id || a.t - b.t);
    else items.sort((a, b) => a.t - b.t);
    return items;
  }, [filteredData, f.sort]);

  // Get hero image from first festival
  const heroImage = festivals?.[0]?.image_large_url || "/placeholder.svg";

  // Total count - count parent festivals as 1 festival each, plus standalone
  const totalCount = filteredData.parentFestivals.length + filteredData.standaloneFestivals.length;

  // Generate JSON-LD for festivals list
  const allFilteredFestivals = [...filteredData.standaloneFestivals, ...filteredData.parentFestivals.flatMap(p => p.events)];
  const jsonLd = allFilteredFestivals.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Festivales en España y Europa",
    "description": "Lista de festivales de música disponibles en España y Europa",
    "numberOfItems": allFilteredFestivals.length,
    "itemListElement": allFilteredFestivals.slice(0, 20).filter(f => !startOf(f).startsWith('9999')).map((festival, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@type": "Festival",
        "name": festival.event_name,
        "startDate": startOf(festival),
        "endDate": festival.festival_end_date || (festival as any).end_date || startOf(festival),
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "eventStatus": festival.sold_out ? "https://schema.org/SoldOut" : "https://schema.org/EventScheduled",
        "url": `https://feelomove.com/${locale === 'en' ? 'en/festivals' : 'festivales'}/${festival.event_slug}`,
        "description": locale === 'en'
          ? `${festival.event_name} music festival in ${festival.venue_city}. Buy tickets and book nearby hotels.`
          : `Festival de música ${festival.event_name} en ${festival.venue_city}. Compra entradas y reserva hotel cercano.`,
        ...(festival.image_large_url && { "image": [festival.image_large_url] }),
        "location": {
          "@type": "Place",
          "name": festival.venue_name || festival.venue_city,
          "address": {
            "@type": "PostalAddress",
            "addressLocality": festival.venue_city
          }
        },
        "organizer": {
          "@type": "Organization",
          "name": "FEELOMOVE+",
          "url": "https://feelomove.com"
        },
        "offers": {
          "@type": "Offer",
          "url": `https://feelomove.com/${locale === 'en' ? 'en/festivals' : 'festivales'}/${festival.event_slug}`,
          ...(festival.price_min_incl_fees != null && festival.price_min_incl_fees > 0 && { "price": festival.price_min_incl_fees }),
          "priceCurrency": "EUR",
          "availability": festival.sold_out ? "https://schema.org/SoldOut" : "https://schema.org/InStock"
        },
        ...(festival.festival_headliners && festival.festival_headliners.length > 0 && {
          "performer": festival.festival_headliners.map(name => ({
            "@type": "MusicGroup",
            "name": name
          }))
        })
      }
    }))
  } : null;

  return (
    <>
      <SEOHead
        title={locale === 'en' ? `Music Festivals Spain and Europe ${SEASON} — Tickets & Hotels` : `Festivales de Música España y Europa ${SEASON} — Entradas y Hoteles`}
        description={locale === 'en' ? `The best music festivals in Spain and Europe ${SEASON}. Buy tickets and book a hotel near the venue at FEELOMOVE+.` : `Los mejores festivales de música en España y Europa ${SEASON}. Compra entradas y reserva hotel cerca del recinto en FEELOMOVE+.`}
        canonical={locale === 'en' ? "/en/festivals" : "/festivales"}
        keywords={locale === 'en' ? `festivals spain ${SEASON}, music festivals, summer festivals, festivals madrid, festivals barcelona` : `festivales españa ${SEASON}, festivales música, festivales verano, festivales madrid, festivales barcelona`}
        pageType="CollectionPage"
        jsonLd={jsonLd || undefined}
        breadcrumbs={[
          { name: t("Inicio"), url: "/" },
          { name: t("Festivales") }
        ]}
      />
      
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-4 md:py-8 mt-16">
          
          {/* Breadcrumbs - hidden on mobile */}
          <div className="hidden md:block mb-4">
            <Breadcrumbs />
          </div>
          
          {/* Hero Image - hidden on mobile for faster content access */}
          <div className="hidden md:block">
            <PageHero 
              title={t("Festivales de Música en España y Europa")} 
              subtitle={t("Entradas + hotel para los mejores festivales")}
              imageUrl={heroImage} 
              priority={true}
            />
          </div>
          
          {/* Mobile Header - compact */}
          <div className="md:hidden mb-3">
            <h1 className="text-xl font-bold text-foreground">{t("Festivales en España y Europa")}</h1>
            <p className="text-sm text-muted-foreground">{totalCount} {t("festivales disponibles")}</p>
          </div>

          {locale === 'en' && (
            <Link to="/en/festivals-in-spain-2027" className="block mb-4 rounded-2xl bg-muted px-4 py-3 text-sm font-bold hover:underline">
              Coming to Spain? See all the big festivals in Spain 2027, with dates, airports and hotels →
            </Link>
          )}

          {/* Desktop H2 */}
          <h2 className="hidden md:block text-2xl font-semibold text-foreground mt-6 mb-4">
            {t("Próximos festivales y eventos musicales destacados en España y Europa")}
          </h2>
          
          {/* Description - desktop only */}
          <div className="hidden md:block prose prose-lg max-w-none mb-6" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 80px' }}>
            <p className="text-muted-foreground leading-relaxed">
              {t("Descubre todos los festivales de música en España y Europa. Desde festivales de verano hasta eventos multi-día. Encuentra tu festival perfecto y reserva hotel cerca del recinto.")}
            </p>
          </div>

          <ListFilters
            state={filters}
            countries={countries}
            eventCities={inCountry.map((x: any) => x.venue_city)}
            cities={cities}
            genres={genres}
            artists={artists}
            months={months}
            sortOptions={["recent", "date-asc"]}
            searchPlaceholder={t("Buscar artista, festival...")}
          />

          {/* Festival Cards - Mobile List / Desktop Grid */}
          {isLoading ? (
            <>
              {/* Mobile List Skeleton */}
              <div className="md:hidden space-y-0">
                {[...Array(6)].map((_, i) => (
                  <FestivalListCardSkeleton key={i} />
                ))}
              </div>
              {/* Desktop Grid Skeleton */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(6)].map((_, i) => (
                  <FestivalCardSkeleton key={i} />
                ))}
              </div>
            </>
          ) : totalCount === 0 ? (
            <div className="text-center py-16" style={{ contentVisibility: 'auto', containIntrinsicSize: '0 200px' }}>
              <p className="text-xl text-muted-foreground mb-4">{t("No se encontraron festivales")}</p>
              <p className="text-muted-foreground">{t("Prueba ajustando los filtros o la búsqueda")}</p>
            </div>
          ) : (
            <>
              {/* Mobile: Compact List View */}
              <div className="md:hidden -mx-4">
                {mergedItems.map((it, index) => (
                  <FestivalListCard
                    key={it.key}
                    festival={it.item as any}
                    priority={index < 6}
                    position={index + 1}
                  />
                ))}
              </div>

              {/* Desktop: Grid View */}
              <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {mergedItems.map((it, index) =>
                  it.kind === "parent" ? (
                    <ParentFestivalCard key={it.key} festival={it.item} priority={index < 4} />
                  ) : (
                    <FestivalCard key={it.key} festival={it.item} priority={index < 4} />
                  )
                )}
              </div>
            </>
          )}
        </div>
        <Footer />
      </div>
    </>
  );
};

export default Festivales;
