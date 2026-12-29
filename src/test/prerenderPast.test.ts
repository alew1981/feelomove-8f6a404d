/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const future = new Date(Date.now() + 90 * 864e5).toISOString();
const past = new Date(Date.now() - 30 * 864e5).toISOString();
const DATA: Record<string, unknown[]> = {
  mv_events_meta_tags: [{ slug: "morat-alicante", event_type: "concierto", name: "Morat", event_date: future, og_title: "Entradas Morat Alicante", meta_description: "d", og_image: null, additional_metadata: { artist: "Morat", city: "Alicante", venue: "Plaza" }, noindex: false, canonical_url: null }],
  tm_tbl_events: [{ slug: "morat-sevilla", name: "Morat", event_type: "concierto", event_date: past, venue_city: "Sevilla", venue_name: "Cartuja", primary_attraction_name: "Morat" }],
  an_v_gsc_past_event_slugs: [{ slug: "morat-sevilla" }],
};
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (t: string) => {
      let lt = false;
      return new Proxy({}, {
        get: (_o, k) => {
          if (k === "then") return (res: any) => res({ data: t === "tm_tbl_events" ? (lt ? DATA.tm_tbl_events : []) : DATA[t] || [], error: null });
          if (k === "lt") return function (this: any) { lt = true; return this; };
          return function (this: any) { return this; };
        },
      });
    },
  }),
}));

describe("prerender eventos pasados", () => {
  it("escribe la ficha pasada con noindex,follow y enlaces al artista", async () => {
    const { prerenderSeoPages } = await import("../utils/prerender");
    const dir = mkdtempSync(join(tmpdir(), "pr-"));
    writeFileSync(join(dir, "index.html"), '<!doctype html><html lang="en"><head><title>x</title><meta name="description" content="x"></head><body><div id="root"></div></body></html>');
    await prerenderSeoPages(dir, { minEvents: 0 });
    const f = join(dir, "conciertos/morat-sevilla/index.html");
    expect(existsSync(f)).toBe(true);
    const html = readFileSync(f, "utf8");
    expect(html).toContain('content="noindex, follow"');
    expect(html).toContain("Evento finalizado");
    expect(html).toContain('href="/conciertos/morat-alicante"');
    expect(html).toContain('href="/conciertos/morat"');
  });
});
