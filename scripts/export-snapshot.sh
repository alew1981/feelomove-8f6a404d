#!/usr/bin/env bash
# Foto de datos para servir la web en estático (corte de Supabase, 29/12).
# SOLO LECTURA: no cambia nada en la base de datos.
# Uso: en tu ordenador, con psql instalado:
#   export DATABASE_URL='<cadena de conexión de Supabase: Project Settings > Database > Connection string, modo Session>'
#   bash exportar-foto.sh
# La cadena lleva la contraseña: no la pegues en el chat.
set -euo pipefail
OUT="${OUT:-snapshot-export}"
mkdir -p "$OUT"
FUT="event_date >= now() - interval '1 day'"
EVF="event_id in (select id from tm_tbl_events where $FUT)"

dump () { # $1 = nombre de archivo, $2 = consulta
  echo "-> $1"
  psql "$DATABASE_URL" -X -q -At -v ON_ERROR_STOP=1 \
    -c "set statement_timeout='120s'; select coalesce(json_agg(t),'[]'::json) from ($2) t" > "$OUT/$1.json"
  ls -lh "$OUT/$1.json" | awk '{print "   " $5}'
}

# Con fecha: solo futuros (desde ayer)
for t in mv_concerts_cards mv_festivals_cards mv_list_events mv_list_packs mv_events_meta_tags \
         lovable_mv_event_product_page_conciertos lovable_mv_event_product_page_festivales tm_tbl_events; do
  dump "$t" "select * from $t where $FUT"
done

# Sin fecha: completas
for t in mv_destinations_cards mv_attractions mv_genres_cards mv_internal_links mv_events_schema_org \
         mv_artists_seo_content mv_cities_seo_content mv_genres_seo_content mv_artists_schema_org \
         tm_tbl_artist_content tm_tbl_city_content v_tour_content_live v_artist_tour_compare tm_tbl_festival_details \
         lite_tbl_city_mapping tm_translations ext_event_content ext_event_hotels v_radar_preventas; do
  dump "$t" "select * from $t"
done

dump ext_events "select * from ext_events where publicado"
dump slug_redirects "select * from slug_redirects"

# Por evento: solo eventos futuros
for t in v_event_venue_travel v_event_hotel_uplift v_event_cheapest_hotel; do
  dump "$t" "select * from $t where $EVF"
done

dump lite_tbl_event_hotel_prices "select event_id, hotel_id, min_price, suggested_selling_price, checkin_date, checkout_date, nights, is_available
  from lite_tbl_event_hotel_prices where is_available and $EVF"

dump v_lite_tbl_hotels "select id, name, main_photo, thumbnail, hotel_description, stars, rating, review_count, address, city, latitude, longitude, facility_names_es
  from v_lite_tbl_hotels where id in (select hotel_id from lite_tbl_event_hotel_prices where is_available and $EVF)"

dump an_v_gsc_past_event_slugs "select slug from an_v_gsc_past_event_slugs"
# Eventos ya celebrados con visitas de Google: el prerender les hace página noindex con las próximas fechas
dump tm_tbl_events_past "select id, slug, name, event_type, event_date, venue_city, venue_name, primary_attraction_name, domain, is_package, is_transport
  from tm_tbl_events where slug in (select slug from an_v_gsc_past_event_slugs) and event_date < now() - interval '1 day'"

# Código de dos funciones para reproducirlas en el navegador
dump funciones "select p.proname, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in ('list_event_facets','get_genres_with_sample_images')"

echo "Hecho. Archivos en $OUT"
du -sh "$OUT"
