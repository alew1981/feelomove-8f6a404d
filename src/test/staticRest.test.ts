import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { StaticApi, shardOf, type Row, type SnapshotManifest } from "../lib/staticRest";
import { STATIC_RPCS } from "../lib/staticRpc";

const concerts: Row[] = [
  { id: "1", name: "Warcry", slug: "warcry-madrid", artist_name: "Warcry", venue_city: "Madrid", event_date: "2027-01-09T19:30:00+00:00", price_min_incl_fees: 43, attraction_names: ["Warcry"], sold_out: null },
  { id: "2", name: "André Rieu 2027", slug: "andre-rieu-madrid", artist_name: "André Rieu", venue_city: "Madrid", event_date: "2027-05-10T20:00:00+00:00", price_min_incl_fees: 60, attraction_names: ["André Rieu"], sold_out: false },
  { id: "3", name: "Karol G | Parking", slug: "karol-g-parking", artist_name: "Karol G", venue_city: "Sevilla", event_date: "2027-06-01T20:00:00+00:00", price_min_incl_fees: null, attraction_names: [], sold_out: true },
  { id: "4", name: "Old show", slug: "old", artist_name: "Old", venue_city: "Bilbao", event_date: "2025-01-01T20:00:00+00:00", price_min_incl_fees: 10, attraction_names: [], sold_out: false },
];
const events: Row[] = concerts.map((c) => ({ id: c.id, slug: c.slug, event_type: "concert", name: c.name, image_large_url: `img-${c.id}` }));
const listEvents: Row[] = concerts.map((c, i) => ({ ...c, country_code: i === 2 ? "DE" : "ES", genre: i % 2 ? "Pop" : "Rock", is_service: i === 2, is_festival: false, venue_city_slug: String(c.venue_city).toLowerCase() }));

const SHARDS = 4;
const files: Record<string, Row[]> = {
  "mv_concerts_cards.json": concerts,
  "mv_list_events.json": listEvents,
  "mv_list_packs.json": [],
  "mv_genres_cards.json": [{ genre_name: "Rock", event_count: 5, image_genres: "r.jpg" }, { genre_name: "Pop", event_count: 9, image_genres: "p.jpg" }],
  "tm_tbl_events.index.json": events.map((e) => ({ id: e.id, slug: e.slug, event_type: e.event_type })),
};
for (let n = 0; n < SHARDS; n++) files[`tm_tbl_events/${n}.json`] = events.filter((e) => shardOf(e.slug, SHARDS) === n);
const manifest: SnapshotManifest = {
  generated_at: "2026-12-28T22:13:00Z",
  tables: {
    mv_concerts_cards: { file: "mv_concerts_cards.json" },
    mv_list_events: { file: "mv_list_events.json" },
    mv_list_packs: { file: "mv_list_packs.json" },
    mv_genres_cards: { file: "mv_genres_cards.json" },
    tm_tbl_events: { shardKey: "slug", shards: SHARDS, dir: "tm_tbl_events", index: "tm_tbl_events.index.json", indexColumns: ["id", "slug", "event_type"] },
  },
};
const loaded: string[] = [];
const api = new StaticApi({ manifest: async () => manifest, file: async (p) => { loaded.push(p); return files[p] || []; } }, STATIC_RPCS);
const db = createClient("https://x.supabase.co", "anon", { global: { fetch: api.fetch as typeof fetch } }) as any;

describe("copia estática con supabase-js", () => {
  it("select, filtros, orden y límite", async () => {
    const { data, error } = await db.from("mv_concerts_cards").select("id, name").gte("event_date", "2026-12-29T00:00:00.000Z").order("event_date", { ascending: false }).limit(2);
    expect(error).toBeNull();
    expect(data).toEqual([{ id: "3", name: "Karol G | Parking" }, { id: "2", name: "André Rieu 2027" }]);
  });
  it("ilike con %, not imatch, in, is, cs y or", async () => {
    expect((await db.from("mv_concerts_cards").select("id").ilike("artist_name", "%andré%")).data).toEqual([{ id: "2" }]);
    expect((await db.from("mv_concerts_cards").select("id").not("name", "imatch", "parking|suite").gte("event_date", "2026-12-29")).data.map((r: Row) => r.id)).toEqual(["1", "2"]);
    expect((await db.from("mv_concerts_cards").select("id").in("id", ["1", "4"])).data.map((r: Row) => r.id)).toEqual(["1", "4"]);
    expect((await db.from("mv_concerts_cards").select("id").not("sold_out", "is", true)).data.map((r: Row) => r.id)).toEqual(["1", "2", "4"]);
    expect((await db.from("mv_concerts_cards").select("id").contains("attraction_names", ["Warcry"])).data).toEqual([{ id: "1" }]);
    expect((await db.from("mv_concerts_cards").select("id").or("venue_city.ilike.%sevilla%,artist_name.eq.\"Warcry\"")).data.map((r: Row) => r.id)).toEqual(["1", "3"]);
  });
  it("range y count exact (también head)", async () => {
    const r = await db.from("mv_concerts_cards").select("*", { count: "exact" }).order("id").range(1, 2);
    expect(r.data.map((x: Row) => x.id)).toEqual(["2", "3"]);
    expect(r.count).toBe(4);
    const h = await db.from("mv_concerts_cards").select("*", { count: "exact", head: true }).eq("venue_city", "Madrid");
    expect(h.count).toBe(2);
  });
  it("maybeSingle y single", async () => {
    expect((await db.from("mv_concerts_cards").select("slug").eq("id", "1").maybeSingle()).data).toEqual({ slug: "warcry-madrid" });
    expect((await db.from("mv_concerts_cards").select("slug").eq("id", "99").maybeSingle()).data).toBeNull();
    expect((await db.from("mv_concerts_cards").select("slug").eq("id", "2").single()).data).toEqual({ slug: "andre-rieu-madrid" });
  });
  it("tabla partida: por clave lee solo su parte; sin clave usa el índice", async () => {
    loaded.length = 0;
    const one = await db.from("tm_tbl_events").select("*").eq("slug", "warcry-madrid");
    expect(one.data[0].image_large_url).toBe("img-1");
    expect(loaded).toEqual([`tm_tbl_events/${shardOf("warcry-madrid", SHARDS)}.json`]);
    loaded.length = 0;
    const idx = await db.from("tm_tbl_events").select("event_type, slug").eq("id", "2");
    expect(idx.data).toEqual([{ event_type: "concert", slug: "andre-rieu-madrid" }]);
    expect(loaded).toEqual(["tm_tbl_events.index.json"]);
  });
  it("tabla que no está en la copia: error, no datos inventados", async () => {
    const r = await db.from("an_demand_weights").select("*");
    expect(r.error).not.toBeNull();
  });
  it("escrituras rechazadas (sin falso «hecho»)", async () => {
    const r = await db.from("mv_concerts_cards").insert({ id: "9" });
    expect(r.error).not.toBeNull();
  });
  it("RPC: géneros y facetas como en SQL", async () => {
    expect((await db.rpc("get_genres_with_sample_images", { p_limit: 1 })).data).toEqual([{ genre_name: "Pop", event_count: 9, sample_image_url: "p.jpg" }]);
    const f = (await db.rpc("list_event_facets", { p_festival: false, p_country: "all", p_city_slug: null, p_genre: null, p_packs: false })).data;
    expect(f.total).toBe(2); // futuros, sin servicios
    expect(f.countries).toEqual([{ code: "ES", count: 2 }]);
    expect(f.cities).toEqual(["Madrid"]);
    expect(f.artists).toEqual(["André Rieu", "Warcry"]);
  });
});
