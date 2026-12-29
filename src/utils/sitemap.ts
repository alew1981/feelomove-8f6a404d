import { createClient } from '@supabase/supabase-js';
import type { Database } from '../integrations/supabase/types';
import { buildFetch } from './buildSnapshot';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { slugify } from './prerender';
import { CITY_MONTH_MIN_EVENTS, cityMonthPath, monthKeyOf } from '../lib/cityMonth';
import { NON_CONCERT_PATTERN } from "../lib/nonConcert";
import { isServiceOnly } from "../lib/serviceOnly";

interface SitemapUrl {
  loc: string;
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: number;
}

const generateUrlXml = (url: SitemapUrl): string => {
  let urlXml = `  <url>\n    <loc>${url.loc}</loc>`;
  if (url.lastmod) {
    urlXml += `\n    <lastmod>${url.lastmod}</lastmod>`;
  }
  if (url.changefreq) {
    urlXml += `\n    <changefreq>${url.changefreq}</changefreq>`;
  }
  if (url.priority !== undefined) {
    urlXml += `\n    <priority>${url.priority}</priority>`;
  }
  urlXml += `\n  </url>`;
  return urlXml;
};

// PostgREST devuelve como mucho 1.000 filas por petición: hay que paginar (antes el sitemap
// se quedaba en 1.000 de ~6.000 conciertos y 1.000 de ~2.500 artistas).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchAll(build: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>, max = 50000): Promise<any[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out: any[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(from, from + 999);
    // Un fallo de la BD no debe romper el build (antes se ignoraba igual): se sigue con lo descargado
    if (error) { console.warn('⚠️ Sitemap: consulta fallida', error.message || error); break; }
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const isVipSlug = (slug: string) => /(^|-)(paquetes-vip|vip)(-|$)/.test(slug);

const wrapInUrlset = (urlsXml: string): string => {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`;
};

export const generateSitemap = async (): Promise<string> => {
  const supabase = createClient<Database>(
    "https://wcyjuytpxxqailtixept.supabase.co",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndjeWp1eXRweHhxYWlsdGl4ZXB0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ2MDMzMzksImV4cCI6MjA4MDE3OTMzOX0.hp94Zif6FlBkKEa3vXVGUOVeesjDnBQWvNb0uktgj2I",
    { global: { fetch: buildFetch } }
  );
  
  const baseUrl = "https://feelomove.com";
  const today = new Date().toISOString().split('T')[0];

  // ========================================
  // 1. CONCERTS (ES + EN)
  // ========================================
  console.log('Generating concert sitemaps...');
  // Mismos eventos que el prerender: mv_events_meta_tags indexables, sin VIP ni los que tienen otra canónica
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
const metaRows = await fetchAll((a, b) => (supabase as any)
    .from("mv_events_meta_tags")
    .select("slug, event_type, name, event_date, canonical_url, additional_metadata")
    .eq("noindex", false)
    .gte("event_date", new Date().toISOString())
    .order("slug", { ascending: true })
    .range(a, b));
  // Fichas solo de servicio (parking, bus, Fast Track, upgrades sin entrada): el prerender las marca noindex
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const transportRows = await fetchAll((a, b) => (supabase as any)
    .from("tm_tbl_events")
    .select("slug")
    .eq("is_transport", true)
    .gte("event_date", new Date().toISOString())
    .order("slug", { ascending: true })
    .range(a, b));
  const transportSlugs = new Set<string>(transportRows.map((r) => r.slug).filter(Boolean));
  const indexable = metaRows.filter(
    (r) =>
      r.slug &&
      !isVipSlug(r.slug) &&
      !isServiceOnly({ name: r.name, is_transport: transportSlugs.has(r.slug) }) &&
      (!r.canonical_url || String(r.canonical_url).endsWith(`/${r.slug}`)),
  );
  const concerts = indexable.filter((r) => r.event_type === "concert");

  // lastmod = fecha en que el evento entró en la web (tm_tbl_events.created_at), nunca la fecha
  // del concierto: una fecha futura en lastmod hace que Google deje de fiarse del campo. Así,
  // y con sitemap-new.xml, las fichas nuevas se rastrean antes (lo que hizo funcionar feb 2026).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createdRows = await fetchAll((a, b) => (supabase as any)
    .from("tm_tbl_events")
    .select("slug, created_at")
    .gte("event_date", new Date().toISOString())
    .order("slug", { ascending: true })
    .range(a, b));
  const createdBySlug = new Map<string, string>();
  for (const r of createdRows) {
    if (!r.slug || !r.created_at) continue;
    const d = String(r.created_at).slice(0, 10);
    const prev = createdBySlug.get(r.slug);
    if (!prev || d < prev) createdBySlug.set(r.slug, d);
  }
  const lastmodFor = (slug: string): string => {
    const d = createdBySlug.get(slug);
    return d && d <= today ? d : today;
  };
  const newSince = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const newUrls: SitemapUrl[] = [];

  const concertUrlsEs: SitemapUrl[] = [];
  const concertUrlsEn: SitemapUrl[] = [];
  if (concerts) {
    concerts.forEach((concert) => {
      if (concert.slug) {
        const lastmod = lastmodFor(concert.slug);
        const es = { loc: `${baseUrl}/conciertos/${concert.slug}`, lastmod, changefreq: 'daily' as const, priority: 0.8 };
        const en = { loc: `${baseUrl}/en/tickets/${concert.slug}`, lastmod, changefreq: 'daily' as const, priority: 0.8 };
        concertUrlsEs.push(es);
        concertUrlsEn.push(en);
        if (createdBySlug.has(concert.slug) && lastmod >= newSince) newUrls.push(es, en);
      }
    });
  }
  console.log(`Generated ${concertUrlsEs.length} concert URLs (ES + EN)`);

  // ========================================
  // 2. FESTIVALS (ES + EN)
  // ========================================
  console.log('Generating festival sitemaps...');
  const { data: festivalPages } = await supabase
    .from("mv_festivals_cards")
    .select("canonical_slug").not("name", "imatch", NON_CONCERT_PATTERN)
    .order("canonical_slug", { ascending: true });

  const festivalUrlsEs: SitemapUrl[] = [];
  const festivalUrlsEn: SitemapUrl[] = [];
  if (festivalPages) {
    const seenSlugs = new Set<string>();
    festivalPages.forEach((festival) => {
      // Tarjetas de "festival" que son solo un servicio (p. ej. fast-track-forum-karlin-prague)
      if (festival.canonical_slug && isServiceOnly({ name: festival.canonical_slug.replace(/-/g, " ") })) return;
      if (festival.canonical_slug && !seenSlugs.has(festival.canonical_slug)) {
        seenSlugs.add(festival.canonical_slug);
        festivalUrlsEs.push({ loc: `${baseUrl}/festivales/${festival.canonical_slug}`, changefreq: 'weekly', priority: 0.7 });
        festivalUrlsEn.push({ loc: `${baseUrl}/en/festivals/${festival.canonical_slug}`, changefreq: 'weekly', priority: 0.7 });
      }
    });
  }

  const festivalEvents = indexable.filter((r) => r.event_type === "festival");

  if (festivalEvents) {
    const seenFest = new Set(festivalUrlsEs.map((u) => u.loc));
    festivalEvents.forEach((event) => {
      if (event.slug && !seenFest.has(`${baseUrl}/festivales/${event.slug}`)) {
        const lastmod = lastmodFor(event.slug);
        const es = { loc: `${baseUrl}/festivales/${event.slug}`, lastmod, changefreq: 'daily' as const, priority: 0.8 };
        const en = { loc: `${baseUrl}/en/festivals/${event.slug}`, lastmod, changefreq: 'daily' as const, priority: 0.8 };
        festivalUrlsEs.push(es);
        festivalUrlsEn.push(en);
        if (createdBySlug.has(event.slug) && lastmod >= newSince) newUrls.push(es, en);
      }
    });
  }
  console.log(`Generated ${festivalUrlsEs.length} festival URLs (ES + EN)`);

  // ========================================
  // 3. ARTISTS (ES + EN)
  // ========================================
  console.log('Generating artist sitemaps...');
  // Solo artistas con fechas futuras (el prerender solo genera esos)
  // y además con algún evento que case por nombre o slug, igual que el prerender: si no, la URL
  // sirve el HTML genérico sin canónica (p. ej. festivales que están en mv_attractions)
  const eventArtistKeys = new Set(
    metaRows
      .filter((r) => r.slug && !isVipSlug(r.slug) && !isServiceOnly({ name: r.name, is_transport: transportSlugs.has(r.slug) }))
      .map((r) => slugify(String(r.additional_metadata?.artist || r.name || "")))
      .filter(Boolean),
  );
  // lastmod del artista = lo más reciente entre su última fecha nueva en la web y su texto propio
  // (ficha de artista o gira europea). Sin lastmod, Google no volvía a rastrear las fichas tras
  // ponerles texto (Karol G sin rastrear desde agosto, Olivia Rodrigo desconocida a 22/12).
  const artistLastmod = new Map<string, string>();
  const bump = (key: string, d: string | undefined) => {
    if (!key || !d) return;
    const day = d.slice(0, 10) <= today ? d.slice(0, 10) : today;
    const prev = artistLastmod.get(key);
    if (!prev || day > prev) artistLastmod.set(key, day);
  };
  for (const r of metaRows) {
    if (!r.slug || isVipSlug(r.slug)) continue;
    bump(slugify(String(r.additional_metadata?.artist || r.name || "")), createdBySlug.get(r.slug));
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: ac } = await (supabase as any).from("tm_tbl_artist_content").select("artist_slug, generated_at");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of ac || []) bump(String(r.artist_slug || ""), r.generated_at ? String(r.generated_at) : undefined);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: tc } = await (supabase as any).from("tm_tbl_tour_content").select("artist_slug, updated_at");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of tc || []) bump(String(r.artist_slug || ""), r.updated_at ? String(r.updated_at) : undefined);
  } catch (e) {
    console.warn("Sin fechas de contenido de artista:", e);
  }
  const artists = await fetchAll((a, b) => supabase
    .from("mv_attractions")
    .select("attraction_slug, attraction_name")
    .gte("next_event_date", new Date().toISOString().split('T')[0])
    .order("attraction_slug", { ascending: true })
    .range(a, b));

  const artistUrlsEs: SitemapUrl[] = [];
  const artistUrlsEn: SitemapUrl[] = [];
  if (artists) {
    artists.forEach((artist) => {
      if (artist.attraction_slug && (eventArtistKeys.has(slugify(artist.attraction_name || "")) || eventArtistKeys.has(artist.attraction_slug))) {
        const lastmod = artistLastmod.get(artist.attraction_slug) || artistLastmod.get(slugify(artist.attraction_name || ""));
        const es = { loc: `${baseUrl}/conciertos/${artist.attraction_slug}`, lastmod, changefreq: 'weekly' as const, priority: 0.7 };
        const en = { loc: `${baseUrl}/en/tickets/${artist.attraction_slug}`, lastmod, changefreq: 'weekly' as const, priority: 0.7 };
        artistUrlsEs.push(es);
        artistUrlsEn.push(en);
        // Fichas de artista con texto o fechas nuevas en los últimos 14 días también van a sitemap-new.xml
        if (lastmod && lastmod >= newSince) newUrls.push(es, en);
      }
    });
  }
  console.log(`Generated ${artistUrlsEs.length} artist URLs (ES + EN)`);

  // ========================================
  // 4. DESTINATIONS (ES + EN)
  // ========================================
  console.log('Generating destination sitemaps...');
  const destinations = await fetchAll((a, b) => supabase
    .from("mv_destinations_cards")
    .select("city_slug")
    .order("city_slug", { ascending: true })
    .range(a, b));

  const destinationUrlsEs: SitemapUrl[] = [];
  const destinationUrlsEn: SitemapUrl[] = [];
  if (destinations) {
    destinations.forEach((dest) => {
      if (dest.city_slug) {
        destinationUrlsEs.push({ loc: `${baseUrl}/destinos/${dest.city_slug}`, changefreq: 'weekly', priority: 0.7 });
        destinationUrlsEn.push({ loc: `${baseUrl}/en/destinations/${dest.city_slug}`, changefreq: 'weekly', priority: 0.7 });
      }
    });
  }
  // Ciudad + mes (/destinos/madrid/enero-2027): mismos umbrales que el prerender
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
const cityEvents = await fetchAll((a, b) => (supabase as any)
    .from("mv_list_events")
    .select("venue_city_slug, event_date")
    .eq("is_service", false)
    .gte("event_date", new Date().toISOString())
    .order("id", { ascending: true })
    .range(a, b));
  const cityMonthCount = new Map<string, number>();
  const knownCities = new Set(destinationUrlsEs.map((u) => u.loc.split('/').pop()));
  for (const e of cityEvents) {
    const k = monthKeyOf(e.event_date);
    if (!e.venue_city_slug || !k || !knownCities.has(e.venue_city_slug)) continue;
    const key = `${e.venue_city_slug}|${k}`;
    cityMonthCount.set(key, (cityMonthCount.get(key) || 0) + 1);
  }
  for (const [key, n] of [...cityMonthCount.entries()].sort()) {
    if (n < CITY_MONTH_MIN_EVENTS) continue;
    const [city, k] = key.split('|');
    destinationUrlsEs.push({ loc: `${baseUrl}${cityMonthPath(city, k, 'es')}`, changefreq: 'daily', priority: 0.7 });
    destinationUrlsEn.push({ loc: `${baseUrl}${cityMonthPath(city, k, 'en')}`, changefreq: 'daily', priority: 0.7 });
  }
  console.log(`Generated ${destinationUrlsEs.length} destination URLs (ES + EN), incl. city + month`);

  // ========================================
  // 5. STATIC PAGES (ES + EN)
  // ========================================
  const staticPagesEs: SitemapUrl[] = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: 1.0 },
    { loc: `${baseUrl}/conciertos`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/festivales`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/artistas`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/destinos`, changefreq: 'weekly', priority: 0.8 },
    { loc: `${baseUrl}/preventas`, changefreq: 'daily', priority: 0.7 },
    { loc: `${baseUrl}/about`, changefreq: 'monthly', priority: 0.5 },
  ];
  // Página solo EN "Festivals in Spain" (publicada el 23/12): también en sitemap-new mientras sea nueva
  const FESTIVALS_SPAIN_LASTMOD = '2026-12-23';
  if (FESTIVALS_SPAIN_LASTMOD >= newSince) newUrls.push({ loc: `${baseUrl}/en/festivals-in-spain-2027`, lastmod: FESTIVALS_SPAIN_LASTMOD, changefreq: 'weekly', priority: 0.8 });
  const staticPagesEn: SitemapUrl[] = [
    { loc: `${baseUrl}/en/`, changefreq: 'daily', priority: 1.0 },
    { loc: `${baseUrl}/en/tickets`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/en/festivals`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/en/artists`, changefreq: 'daily', priority: 0.9 },
    { loc: `${baseUrl}/en/destinations`, changefreq: 'weekly', priority: 0.8 },
    { loc: `${baseUrl}/en/presales`, changefreq: 'daily', priority: 0.6 },
    { loc: `${baseUrl}/en/festivals-in-spain-2027`, lastmod: FESTIVALS_SPAIN_LASTMOD, changefreq: 'weekly', priority: 0.8 },
    { loc: `${baseUrl}/en/about`, changefreq: 'monthly', priority: 0.5 },
  ];

  // Dónde dormir: eventos que no vende Ticketmaster (ext_events, anon solo ve los publicados)
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: ext, error } = await (supabase as any)
      .from("ext_events")
      .select("slug, updated_at")
      .eq("publicado", true)
      .gte("fecha_fin", today);
    if (error) throw error;
    for (const e of (ext || []) as { slug: string; updated_at?: string }[]) {
      const lastmod = e.updated_at ? String(e.updated_at).slice(0, 10) : undefined;
      staticPagesEs.push({ loc: `${baseUrl}/donde-dormir/${e.slug}`, lastmod, changefreq: 'weekly', priority: 0.7 });
      staticPagesEn.push({ loc: `${baseUrl}/en/where-to-stay/${e.slug}`, lastmod, changefreq: 'weekly', priority: 0.6 });
    }
    console.log(`Generated ${(ext || []).length * 2} where-to-stay URLs (ES + EN)`);
  } catch (e) {
    console.warn('Sitemap: sin páginas de dónde dormir', e);
  }

  // ========================================
  // 6. GENERATE ALL XML
  // ========================================
  const concertsEsXml = wrapInUrlset(concertUrlsEs.map(generateUrlXml).join('\n'));
  const concertsEnXml = wrapInUrlset(concertUrlsEn.map(generateUrlXml).join('\n'));
  const festivalsEsXml = wrapInUrlset(festivalUrlsEs.map(generateUrlXml).join('\n'));
  const festivalsEnXml = wrapInUrlset(festivalUrlsEn.map(generateUrlXml).join('\n'));
  const artistsEsXml = wrapInUrlset(artistUrlsEs.map(generateUrlXml).join('\n'));
  const artistsEnXml = wrapInUrlset(artistUrlsEn.map(generateUrlXml).join('\n'));
  const destinationsEsXml = wrapInUrlset(destinationUrlsEs.map(generateUrlXml).join('\n'));
  const destinationsEnXml = wrapInUrlset(destinationUrlsEn.map(generateUrlXml).join('\n'));
  const pagesEsXml = wrapInUrlset(staticPagesEs.map(generateUrlXml).join('\n'));
  const pagesEnXml = wrapInUrlset(staticPagesEn.map(generateUrlXml).join('\n'));

  const newXml = wrapInUrlset(newUrls.map(generateUrlXml).join('\n'));
  console.log(`Generated ${newUrls.length} new-event URLs (last 14 days, ES + EN)`);

  // Índice principal PLANO (sitemap.xml y sitemap_index.xml): Google no admite un índice dentro de
  // otro, y antes sitemap.xml era un fichero fijo de marzo que anidaba sitemap-en.xml.
  const indexEntry = (f: string) => `  <sitemap>\n    <loc>${baseUrl}/${f}</loc>\n    <lastmod>${today}</lastmod>\n  </sitemap>`;
  const sitemapIndexEs = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['sitemap-new.xml', 'sitemap-pages.xml', 'sitemap-concerts.xml', 'sitemap-festivals.xml', 'sitemap-artists.xml', 'sitemap-destinations.xml',
  'sitemap-en-pages.xml', 'sitemap-en-tickets.xml', 'sitemap-en-festivals.xml', 'sitemap-en-artists.xml', 'sitemap-en-destinations.xml'].map(indexEntry).join('\n')}
</sitemapindex>`;

  // EN index
  const sitemapIndexEn = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${baseUrl}/sitemap-en-pages.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${baseUrl}/sitemap-en-tickets.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${baseUrl}/sitemap-en-festivals.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${baseUrl}/sitemap-en-artists.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${baseUrl}/sitemap-en-destinations.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
</sitemapindex>`;

  // ========================================
  // 7. WRITE ALL FILES
  // ========================================
  const writeSitemapsToDir = (dir: string) => {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    // ES sitemaps
    writeFileSync(resolve(dir, 'sitemap-concerts.xml'), concertsEsXml);
    writeFileSync(resolve(dir, 'sitemap-festivals.xml'), festivalsEsXml);
    writeFileSync(resolve(dir, 'sitemap-artists.xml'), artistsEsXml);
    writeFileSync(resolve(dir, 'sitemap-destinations.xml'), destinationsEsXml);
    writeFileSync(resolve(dir, 'sitemap-pages.xml'), pagesEsXml);
    writeFileSync(resolve(dir, 'sitemap_index.xml'), sitemapIndexEs);
    writeFileSync(resolve(dir, 'sitemap.xml'), sitemapIndexEs);
    writeFileSync(resolve(dir, 'sitemap-new.xml'), newXml);

    // EN sitemaps
    writeFileSync(resolve(dir, 'sitemap-en.xml'), sitemapIndexEn);
    writeFileSync(resolve(dir, 'sitemap-en-tickets.xml'), concertsEnXml);
    writeFileSync(resolve(dir, 'sitemap-en-festivals.xml'), festivalsEnXml);
    writeFileSync(resolve(dir, 'sitemap-en-artists.xml'), artistsEnXml);
    writeFileSync(resolve(dir, 'sitemap-en-destinations.xml'), destinationsEnXml);
    writeFileSync(resolve(dir, 'sitemap-en-pages.xml'), pagesEnXml);
  };

  try {
    const publicDir = resolve(process.cwd(), 'public');
    const distDir = resolve(process.cwd(), 'dist');

    console.log('Writing sitemaps to public/...');
    writeSitemapsToDir(publicDir);
    console.log('✅ Written sitemaps to public');

    console.log('Writing sitemaps to dist/...');
    writeSitemapsToDir(distDir);
    console.log('✅ Written sitemaps to dist');

    console.log('✅ All sitemaps (ES + EN) generated successfully!');
  } catch (error) {
    console.error('Error writing sitemap files:', error);
  }

  return sitemapIndexEs;
};

// Helper function to get event URL (used by components)
export const getEventUrl = (slug: string, isFestival: boolean): string => {
  return `/${isFestival ? 'festival' : 'concierto'}/${slug}`;
};
