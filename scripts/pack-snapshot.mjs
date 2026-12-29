#!/usr/bin/env node
/**
 * Empaqueta una exportación de Supabase (un JSON por tabla, array de filas) en public/snapshot/
 * para que la web y el build lean de ahí en lugar de la API (ver src/lib/staticRest.ts).
 *
 *   node scripts/pack-snapshot.mjs <carpeta-exportación> [fecha-de-la-foto ISO]
 *
 * - Tablas pequeñas: un archivo.
 * - Tablas grandes: partidas por su clave (shardOf, mismo hash que staticRest.ts) + un índice
 *   ligero con las columnas que usan las consultas sin clave.
 * - Quita columnas que la web no enseña y pesan (SEO de las MVs de tarjetas).
 * - El repo es público: solo entran las tablas de esta lista (nada de an_* salvo slugs de eventos pasados).
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync, readdirSync } from "fs";
import { join, resolve } from "path";

const [, , srcDir, generatedAt] = process.argv;
if (!srcDir) {
  console.error("Uso: node scripts/pack-snapshot.mjs <carpeta-exportación> [fecha ISO]");
  process.exit(1);
}
const OUT = resolve("public/snapshot");

function shardOf(value, shards) {
  const s = String(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % shards;
}

const DROP_CARD_COLS = ["seo_keywords"];

/** Tablas que entran en la copia. shard: [clave, nº de partes, columnas del índice ligero] */
const TABLES = {
  mv_concerts_cards: { drop: DROP_CARD_COLS },
  mv_festivals_cards: { drop: DROP_CARD_COLS },
  mv_list_events: { drop: DROP_CARD_COLS },
  mv_list_packs: {},
  mv_destinations_cards: {},
  mv_attractions: {},
  mv_genres_cards: {},
  mv_internal_links: {},
  mv_artists_seo_content: {},
  mv_cities_seo_content: {},
  mv_genres_seo_content: {},
  mv_artists_schema_org: {},
  tm_tbl_artist_content: {},
  tm_tbl_city_content: {},
  tm_tbl_tour_content: {},
  v_tour_content_live: {},
  v_artist_tour_compare: {},
  tm_tbl_festival_details: {},
  slug_redirects: {},
  lite_tbl_city_mapping: {},
  tm_translations: {},
  ext_events: {},
  ext_event_content: {},
  ext_event_hotels: {},
  v_radar_preventas: {},
  v_event_venue_travel: {},
  // Vacía a propósito: con precios congelados la "subida esa noche" podría ser falsa (Ventas, 29/12).
  v_event_hotel_uplift: { empty: true },
  v_event_cheapest_hotel: {},
  an_v_gsc_past_event_slugs: { keep: ["slug"] },
  v_lite_tbl_hotels: { shard: ["id", 16] },
  mv_events_meta_tags: { shard: ["slug", 64, ["slug", "event_type", "name", "event_date", "noindex", "canonical_url"]] },
  mv_events_schema_org: { shard: ["slug", 64] },
  tm_tbl_events: {
    shard: [
      "slug",
      128,
      ["id", "slug", "event_type", "name", "venue_name", "venue_city", "event_date", "created_at", "is_package", "is_transport", "domain", "url", "price_min_incl_fees", "image_standard_url"],
    ],
  },
  lovable_mv_event_product_page_conciertos: { shard: ["event_slug", 128, ["event_slug", "event_type", "event_date"]] },
  lovable_mv_event_product_page_festivales: { shard: ["event_slug", 64, ["event_slug", "event_type", "event_date"]] },
  lite_tbl_event_hotel_prices: { shard: ["event_id", 128] },
};

const pick = (row, cols) => Object.fromEntries(cols.map((c) => [c, row[c] ?? null]));
const write = (rel, rows) => {
  const p = join(OUT, rel);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, JSON.stringify(rows));
  return statSync(p).size;
};

if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });

const manifest = { generated_at: generatedAt || new Date().toISOString(), tables: {} };
let total = 0;
for (const [table, cfg] of Object.entries(TABLES)) {
  let src = join(srcDir, `${table}.json`);
  // tm_tbl_tour_content = v_tour_content_live sin las columnas calculadas (la vista es t.* + extras)
  if (!existsSync(src) && table === "tm_tbl_tour_content") src = join(srcDir, "v_tour_content_live.json");
  let rows;
  if (cfg.empty) rows = [];
  else if (!existsSync(src)) {
    console.warn(`⚠️  falta ${table}.json (va vacía)`);
    rows = [];
  } else rows = JSON.parse(readFileSync(src, "utf8"));
  if (!Array.isArray(rows)) throw new Error(`${table}: no es un array`);
  if (cfg.keep) rows = rows.map((r) => pick(r, cfg.keep));
  if (cfg.drop) rows = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !cfg.drop.includes(k))));

  if (!cfg.shard) {
    const size = write(`${table}.json`, rows);
    manifest.tables[table] = { file: `${table}.json` };
    total += size;
    console.log(`${table}: ${rows.length} filas, ${(size / 1e6).toFixed(2)} MB`);
    continue;
  }
  const [key, shards, indexColumns] = cfg.shard;
  const parts = Array.from({ length: shards }, () => []);
  for (const r of rows) parts[shardOf(r[key], shards)].push(r);
  let size = 0;
  parts.forEach((p, n) => (size += write(`${table}/${n}.json`, p)));
  const spec = { shardKey: key, shards, dir: table };
  if (indexColumns) {
    size += write(`${table}.index.json`, rows.map((r) => pick(r, indexColumns)));
    Object.assign(spec, { index: `${table}.index.json`, indexColumns });
  }
  manifest.tables[table] = spec;
  total += size;
  console.log(`${table}: ${rows.length} filas en ${shards} partes, ${(size / 1e6).toFixed(2)} MB`);
}
writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
const extra = readdirSync(srcDir).filter((f) => f.endsWith(".json") && !TABLES[f.replace(/\.json$/, "")]);
if (extra.length) console.log(`(no incluidas a propósito: ${extra.join(", ")})`);
console.log(`✅ Copia en public/snapshot: ${(total / 1e6).toFixed(1)} MB, fecha ${manifest.generated_at}`);
