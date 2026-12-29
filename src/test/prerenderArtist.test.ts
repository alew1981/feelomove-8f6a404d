import { describe, it, expect, vi } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const future = new Date(Date.now() + 30 * 864e5).toISOString();
const DATA: Record<string, unknown[]> = {
  mv_events_meta_tags: [{ slug: "hombres-g-madrid", event_type: "concert", name: "Hombres G", event_date: future, og_title: "Entradas Hombres G", meta_description: "x", og_image: null, additional_metadata: { artist: "Hombres G", city: "Madrid", venue: "WiZink", hasPrice: true, minPrice: 40 }, noindex: false, canonical_url: null }],
  tm_tbl_events: [],
  mv_attractions: [{ attraction_name: "Hombres G", attraction_slug: "hombres-g", seo_title: null, meta_description: null, sample_image_url: null }],
  mv_destinations_cards: [],
  tm_tbl_artist_content: [{ artist_name: "Hombres G", artist_slug: "hombres-g", intro_text_es: "Intro <b>ES</b>", bio_short_es: "Bio", faq_es: [{ q: "¿Cuándo tocan?", a: "En Madrid." }], seo_title_es: "Hombres G: entradas", meta_description_es: "Meta ES" }],
};
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (t: string) => {
      const b: any = new Proxy({}, {
        get: (_o, k) => (k === "then" ? (r: any) => r({ data: DATA[t] ?? [], error: null }) : () => b),
      });
      return b;
    },
  }),
}));

describe("prerender de artista con ficha", () => {
  it("incluye el texto, la FAQ visible y el FAQPage JSON-LD", async () => {
    const { prerenderSeoPages } = await import("@/utils/prerender");
    const dir = mkdtempSync(join(tmpdir(), "pr-"));
    writeFileSync(join(dir, "index.html"), '<!doctype html><html lang="es"><head><title>x</title></head><body><div id="root"></div></body></html>');
    await prerenderSeoPages(dir, { minEvents: 0 });
    const html = readFileSync(join(dir, "conciertos/hombres-g/index.html"), "utf8");
    expect(html).toContain("<title>Hombres G: entradas</title>");
    expect(html).toContain("Intro &lt;b&gt;ES&lt;/b&gt;");
    expect(html).toContain("<h3>¿Cuándo tocan?</h3>");
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"MusicGroup"');
  });
});
