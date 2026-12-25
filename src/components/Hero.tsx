import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { supabase } from "@/integrations/supabase/client";
import { normalizeSearch, matchesSearch } from "@/lib/searchUtils";
import { getEventUrl } from "@/lib/eventUtils";
import { useIsMobile } from "@/hooks/use-mobile";
import { getOptimizedCardImage } from "@/lib/imagekitUtils";
import { useTranslation } from "@/hooks/useTranslation";
import { NON_CONCERT_PATTERN } from "@/lib/nonConcert";

// Hero image via ImageKit CDN using Ticketmaster origin
// OPTIMIZED: Uses Ticketmaster image resized via ImageKit transformations
// Mobile: Image NOT rendered at all (see conditional render below)
// Desktop: ImageKit serves optimized WebP with q=70
const IMAGEKIT_ENDPOINT = "https://ik.imagekit.io/feelomove";
const HERO_PATH = "/dam/a/512/655083a1-b8c6-45f5-ba9a-f7c3bca2c512_EVENT_DETAIL_PAGE_16_9.jpg";
const getHeroImage = (width: number, quality: number = 70) => 
  `${IMAGEKIT_ENDPOINT}/tr:w-${width},q-${quality},f-auto${HERO_PATH}`;

// === INLINE SVG ICONS (replaces lucide-react for LCP optimization) ===
const IconSearch = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
  </svg>
);
const IconMapPin = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
  </svg>
);
const IconMusic = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
  </svg>
);
const IconUser = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
  </svg>
);
const IconCalendar = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" />
  </svg>
);
const IconX = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
  </svg>
);
const IconLoader = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v4" /><path d="m16.2 7.8 2.9-2.9" /><path d="M18 12h4" /><path d="m16.2 16.2 2.9 2.9" /><path d="M12 18v4" /><path d="m4.9 19.1 2.9-2.9" /><path d="M2 12h4" /><path d="m4.9 4.9 2.9 2.9" />
  </svg>
);

interface SearchResult {
  type: 'event' | 'artist' | 'destination' | 'genre';
  name: string;
  path: string;
  subtitle?: string;
  image?: string;
}

const Hero = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { t, locale, localePath } = useTranslation();

  // Close results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search as user types
  useEffect(() => {
    const searchTimeout = setTimeout(async () => {
      if (searchQuery.length < 2) {
        setResults([]);
        return;
      }

      setIsSearching(true);
      const searchResults: SearchResult[] = [];
      const normalizedQuery = normalizeSearch(searchQuery);

      try {
        // Search events (concerts + festivals)
        // First get genres, then fetch images for them
        const [concertsRes, festivalsRes, destinationsRes, artistsRes, genresRes] = await Promise.all([
          supabase.from("mv_concerts_cards").select("id, name, slug, venue_city, image_standard_url, artist_name, genre").not("name", "imatch", NON_CONCERT_PATTERN).limit(50),
          supabase.from("mv_festivals_cards").select("id, name, slug, venue_city, image_standard_url, main_attraction, genre").not("name", "imatch", NON_CONCERT_PATTERN).limit(50),
          supabase.from("mv_destinations_cards").select("city_name, city_slug, sample_image_url").limit(50),
          supabase.from("mv_attractions").select("attraction_id, attraction_name, attraction_slug, sample_image_url").limit(50),
          supabase.from("mv_genres_cards").select("genre_name, genre_id").limit(50)
        ]);

        // Build genre image map from concert images
        const genreImageMap: Record<string, string> = {};
        [...(concertsRes.data || []), ...(festivalsRes.data || [])].forEach(event => {
          if (event.genre && event.image_standard_url && !genreImageMap[event.genre]) {
            genreImageMap[event.genre] = event.image_standard_url;
          }
        });

        // Filter concerts (is_festival = false)
        concertsRes.data?.forEach(event => {
          if (matchesSearch(event.name || '', searchQuery) || 
              matchesSearch(event.artist_name || '', searchQuery) ||
              matchesSearch(event.venue_city || '', searchQuery)) {
            searchResults.push({
              type: 'event',
              name: event.name || '',
              path: getEventUrl(event.slug || '', false, locale),
              subtitle: event.venue_city || '',
              image: getOptimizedCardImage(event.image_standard_url)
            });
          }
        });

        // Filter festivals (is_festival = true)
        festivalsRes.data?.forEach(event => {
          if (matchesSearch(event.name || '', searchQuery) ||
              matchesSearch(event.main_attraction || '', searchQuery) ||
              matchesSearch(event.venue_city || '', searchQuery)) {
            searchResults.push({
              type: 'event',
              name: event.name || '',
              path: getEventUrl(event.slug || '', true, locale),
              subtitle: event.venue_city || '',
              image: getOptimizedCardImage(event.image_standard_url)
            });
          }
        });

        // Filter destinations
        destinationsRes.data?.forEach(dest => {
          if (matchesSearch(dest.city_name || '', searchQuery)) {
            searchResults.push({
              type: 'destination',
              name: dest.city_name || '',
              path: `/destinos/${dest.city_slug || encodeURIComponent(dest.city_name || '')}`,
              image: getOptimizedCardImage(dest.sample_image_url)
            });
          }
        });

        // Filter artists
        artistsRes.data?.forEach(artist => {
          if (matchesSearch(artist.attraction_name || '', searchQuery)) {
            searchResults.push({
              type: 'artist',
              name: artist.attraction_name || '',
              path: `/conciertos/${artist.attraction_slug}`,
              image: getOptimizedCardImage(artist.sample_image_url)
            });
          }
        });

        // Filter genres with images
        genresRes.data?.forEach(genre => {
          if (matchesSearch(genre.genre_name || '', searchQuery)) {
            searchResults.push({
              type: 'genre',
              name: genre.genre_name || '',
              path: `/musica/${encodeURIComponent(genre.genre_name || '')}`,
              image: getOptimizedCardImage(genreImageMap[genre.genre_name || ''])
            });
          }
        });

        // Month search (in Spanish)
        const months = [
          { name: 'enero', num: '01' }, { name: 'febrero', num: '02' }, { name: 'marzo', num: '03' },
          { name: 'abril', num: '04' }, { name: 'mayo', num: '05' }, { name: 'junio', num: '06' },
          { name: 'julio', num: '07' }, { name: 'agosto', num: '08' }, { name: 'septiembre', num: '09' },
          { name: 'octubre', num: '10' }, { name: 'noviembre', num: '11' }, { name: 'diciembre', num: '12' }
        ];
        months.forEach(month => {
          if (matchesSearch(month.name, searchQuery)) {
            searchResults.push({
              type: 'event',
              name: `Eventos en ${month.name.charAt(0).toUpperCase() + month.name.slice(1)}`,
              path: `/conciertos?month=${month.num}`
            });
          }
        });

        setResults(searchResults.slice(0, 8));
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(searchTimeout);
  }, [searchQuery]);

  const handleSearch = () => {
    if (searchQuery) {
      navigate(`/eventos?search=${encodeURIComponent(searchQuery)}`);
      setShowResults(false);
    }
  };

  const handleResultClick = (path: string) => {
    navigate(path);
    setShowResults(false);
    setSearchQuery("");
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'artist': return <IconUser className="h-4 w-4 text-accent" />;
      case 'destination': return <IconMapPin className="h-4 w-4 text-accent" />;
      case 'genre': return <IconMusic className="h-4 w-4 text-accent" />;
      default: return <IconCalendar className="h-4 w-4 text-accent" />;
    }
  };

  return (
    <section className="hero-section relative z-10 md:min-h-[750px] flex items-center justify-center md:overflow-hidden">
      {/* Static Image Background - LCP optimized with critical rendering path */}
      {/* MOBILE: No image rendered at all to maximize LCP performance */}
      {/* DESKTOP: ImageKit CDN serves optimized WebP */}
      <div className="absolute inset-0 z-0" style={{ contain: 'strict' }}>
        {!isMobile && (
          <img
            src={getHeroImage(1200, 70)}
            srcSet={`${getHeroImage(800, 70)} 800w, ${getHeroImage(1200, 70)} 1200w, ${getHeroImage(1600, 65)} 1600w`}
            sizes="100vw"
            alt="Conciertos y festivales en España y Europa - FEELOMOVE+"
            className="hero-image w-full h-full object-cover"
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            width={1200}
            height={675}
          />
        )}
        <div className="hero-overlay absolute inset-0 max-md:bg-brand-black md:bg-gradient-to-b md:from-brand-black/80 md:via-brand-black/70 md:to-background" />
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 z-10 text-center pt-20 pb-5 md:pt-32 md:pb-20">
        <div className="animate-fade-in">
          {/* Móvil (fase 2): titular corto de Contenido a la vista; el titular completo sigue en el H1 para Google y lectores de pantalla */}
          <h1 className="text-[26px] leading-tight md:text-6xl lg:text-7xl font-extrabold mb-1.5 md:mb-6 text-white tracking-tight">
            <span className="md:hidden" aria-hidden="true">
              {locale === 'en' ? <>Your gig and your hotel, <span className="text-accent">in one place</span></> : <>Tu concierto y tu hotel, <span className="text-accent">en un sitio</span></>}
            </span>
            <span className="max-md:sr-only">
              {t('Entradas para Conciertos y Festivales en España y Europa')}
              <br />
              <span className="text-accent">{t('+ Hotel. Todo Resuelto.')}</span>
            </span>
          </h1>
          <p className="md:hidden text-sm text-white/80 mb-4 font-medium">
            {locale === 'en' ? 'Tickets and hotels near the venue in Spain and Europe' : 'Entradas y hoteles cerca del recinto en España y Europa'}
          </p>
          <p className="max-md:hidden text-base md:text-xl text-white/90 mb-5 md:mb-12 max-w-3xl mx-auto font-medium">
            {t('Compra entradas y reserva hotel cerca del evento. Ahorra tiempo y dinero con Feelomove+')}
          </p>
        </div>

        {/* Improved Search Bar */}
        <div 
          ref={searchRef}
          className="max-w-3xl mx-auto mb-4 md:mb-16 animate-fade-in animation-delay-150 relative"
        >
          <div className="bg-white rounded-2xl p-1.5 md:p-2 shadow-2xl flex flex-row gap-2">
            <div className="relative flex-1">
              <IconSearch className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder={isMobile ? (locale === 'en' ? 'Search artist, city or festival' : 'Busca artista, ciudad o festival') : t('Buscar por evento, artista, destino, género o mes...')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowResults(true);
                }}
                onFocus={() => setShowResults(true)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-12 pr-10 h-12 md:h-16 text-base border-0 focus-visible:ring-0 focus-visible:ring-offset-0 bg-transparent text-foreground placeholder:text-muted-foreground"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setResults([]);
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <IconX className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button
              onClick={handleSearch}
              aria-label={t('Buscar')}
              className="h-12 md:h-16 px-4 md:px-12 bg-accent hover:bg-accent/90 text-accent-foreground font-bold text-base rounded-xl shadow-lg hover:shadow-xl transition-all"
            >
              <IconSearch className="md:hidden h-5 w-5" />
              <span className="max-md:hidden">{t('Buscar')}</span>
            </Button>
          </div>

          {/* Search Results Dropdown */}
          {showResults && (searchQuery.length >= 2 || isSearching) && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-card rounded-xl shadow-2xl border-2 border-accent/30 overflow-hidden z-50 max-h-[400px] overflow-y-auto">
              {/* Header */}
              <div className="px-4 py-3 border-b border-border bg-muted/50">
                <p className="text-sm font-medium text-foreground">
                  <span className="text-foreground">feelomove</span>
                  <span className="text-accent">+</span>
                  <span className="text-muted-foreground ml-2">resultados</span>
                </p>
              </div>
              
              {isSearching ? (
                <div className="p-6 flex items-center justify-center gap-3 text-muted-foreground">
                  <IconLoader className="h-5 w-5 animate-spin text-accent" />
                  <span className="font-medium">{t('Buscando experiencias...')}</span>
                </div>
              ) : results.length > 0 ? (
                <div className="py-2">
                  {results.map((result, index) => (
                    <Link
                      key={`${result.type}-${result.name}-${index}`}
                      to={result.path}
                      onClick={() => {
                        setShowResults(false);
                        setSearchQuery("");
                      }}
                      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-accent/10 transition-colors text-left group"
                    >
                      {result.image ? (
                        <img 
                          src={result.image} 
                          alt={`${result.name} - ${result.type === 'event' ? 'Evento' : result.type === 'artist' ? 'Artista' : result.type === 'destination' ? 'Destino' : 'Género'}`}
                          className="w-12 h-12 rounded-lg object-cover border border-border group-hover:border-accent transition-colors"
                          width={48}
                          height={48}
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center border border-accent/20 group-hover:border-accent transition-colors">
                          {getIcon(result.type)}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground truncate group-hover:text-accent transition-colors">{result.name}</p>
                        {result.subtitle && (
                          <p className="text-sm text-muted-foreground">{result.subtitle}</p>
                        )}
                      </div>
                      <span className="text-xs font-medium text-accent-foreground capitalize px-3 py-1.5 bg-accent rounded-full">
                        {result.type === 'event' ? t('Evento') : 
                         result.type === 'artist' ? t('Artista') :
                         result.type === 'destination' ? t('Destino') : t('Género')}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : searchQuery.length >= 2 ? (
                <div className="p-6 text-center">
                  <p className="text-muted-foreground mb-2">{t('No se encontraron resultados para')}</p>
                  <p className="font-semibold text-foreground">"{searchQuery}"</p>
                  <p className="text-sm text-muted-foreground mt-3">{t('Prueba con otro término o explora nuestros')} <Link to={localePath('/conciertos')} className="text-accent hover:underline">{t('conciertos')}</Link></p>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Improved 3 Steps */}
        {/* Atajos (móvil): categorías y ciudades a un toque */}
        <div className="md:hidden flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-1">
          {[
            { label: t('Conciertos'), to: '/conciertos' },
            { label: t('Festivales'), to: '/festivales' },
            { label: 'Madrid', to: '/destinos/madrid' },
            { label: 'Barcelona', to: '/destinos/barcelona' },
            { label: 'Valencia', to: '/destinos/valencia' },
            { label: 'Sevilla', to: '/destinos/sevilla' },
          ].map((c) => (
            <Link
              key={c.to}
              to={localePath(c.to)}
              className="shrink-0 h-10 px-4 rounded-full border border-white/40 text-white text-sm font-semibold flex items-center"
            >
              {c.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex flex-row items-center justify-center gap-4 text-white animate-fade-in animation-delay-300">
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md rounded-2xl px-6 py-4 border border-white/20">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center text-accent-foreground font-black text-xl shadow-lg flex-shrink-0">
              1
            </div>
            <div className="text-left">
              <span className="font-bold text-base block">{t('Busca tu evento')}</span>
              <span className="text-sm text-white/70">{t('Encuentra tu concierto ideal')}</span>
            </div>
          </div>
          
          <div className="hidden md:block w-8 h-0.5 bg-accent/50 rounded-full" />
          
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md rounded-2xl px-6 py-4 border border-white/20">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center text-accent-foreground font-black text-xl shadow-lg flex-shrink-0">
              2
            </div>
            <div className="text-left">
              <span className="font-bold text-base block">{t('Elige entradas + hotel')}</span>
              <span className="text-sm text-white/70">{t('Reserva hotel cerca del recinto')}</span>
            </div>
          </div>
          
          <div className="hidden md:block w-8 h-0.5 bg-accent/50 rounded-full" />
          
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md rounded-2xl px-6 py-4 border border-white/20">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center text-accent-foreground font-black text-xl shadow-lg flex-shrink-0">
              3
            </div>
            <div className="text-left">
              <span className="font-bold text-base block">{t('Disfruta la música')}</span>
              <span className="text-sm text-white/70">{t('Vive la experiencia')}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
