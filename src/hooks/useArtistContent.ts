import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ArtistContentData {
  artist_name: string;
  artist_slug: string | null;
  birthday: string | null;
  origin_city: string | null;
  origin_country: string | null;
  genre_tags: string[] | null;
  fun_fact_es: string | null;
  fun_fact_en: string | null;
  discography: Array<{
    album: string;
    year: number;
    description_es?: string;
    highlights_es?: string;
    description_en?: string;
    highlights_en?: string;
  }> | null;
  signature_songs_es: string | null;
  signature_songs_en: string | null;
  bio_short_es: string | null;
  bio_short_en: string | null;
  why_live_es: string | null;
  why_live_en: string | null;
  spain_history_es: string | null;
  spain_history_en: string | null;
  intro_text_es: string | null;
  intro_text_en: string | null;
  faq_es: Array<{ q: string; a: string }> | null;
  faq_en: Array<{ q: string; a: string }> | null;
  seo_title_es: string | null;
  seo_title_en: string | null;
  meta_description_es: string | null;
  meta_description_en: string | null;
}

import { foldSpecialChars } from '@/lib/slugFold';

const toSlug = (s: string) =>
  foldSpecialChars(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/**
 * Índice de artistas con ficha (pocas filas, cacheado 30 min). Antes cada página de artista
 * hacía 2 consultas a tm_tbl_artist_content aunque no hubiera ficha (~1.700 llamadas/h).
 */
function useArtistContentIndex() {
  return useQuery<{ byName: Set<string>; bySlug: Map<string, string> }>({
    queryKey: ['artist-content-index'],
    queryFn: async () => {
      const { data } = await supabase.from('tm_tbl_artist_content').select('artist_name, artist_slug');
      const byName = new Set<string>();
      const bySlug = new Map<string, string>();
      for (const r of (data || []) as { artist_name: string; artist_slug: string | null }[]) {
        byName.add(r.artist_name);
        bySlug.set(r.artist_slug || toSlug(r.artist_name), r.artist_name);
        bySlug.set(toSlug(r.artist_name), r.artist_name);
      }
      return { byName, bySlug };
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: false,
  });
}

/**
 * Ficha editorial del artista (tm_tbl_artist_content). Devuelve null si no tiene ficha.
 */
export function useArtistContent(artistName: string | undefined) {
  const { data: index } = useArtistContentIndex();
  const key = artistName
    ? index?.byName.has(artistName)
      ? artistName
      : index?.bySlug.get(toSlug(artistName)) ?? null
    : null;
  return useQuery<ArtistContentData | null>({
    queryKey: ['artist-content', key],
    queryFn: async () => {
      if (!key) return null;
      const { data, error } = await supabase
        .from('tm_tbl_artist_content')
        .select('*')
        .eq('artist_name', key)
        .maybeSingle();
      if (error) {
        console.warn('Artist content query failed:', error.message);
        return null;
      }
      return (data as unknown as ArtistContentData) ?? null;
    },
    enabled: !!key,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
}
