import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { localizeShell } from "../utils/prerender";

const template = readFileSync("index.html", "utf8");
const visible = (html: string) => {
  const a = html.indexOf('<div id="seo-fallback"');
  const b = html.indexOf('<div id="root">');
  return html.slice(a, b);
};

describe("localizeShell", () => {
  it("deja la cabecera fija en español, sin año y con la marca en minúsculas", () => {
    const shell = visible(localizeShell(template, "es"));
    for (const en of ["Concerts in Spain", "Music Genres", ">Home<", "Concerts and festivals", "2026", "FEELOMOVE"]) {
      expect(shell).not.toContain(en);
    }
    expect(shell).toContain('href="/conciertos"');
    expect(shell).toContain(">Inicio<");
    expect(shell).toContain("feelomove+ · Conciertos y festivales");
  });
  it("en inglés enlaza a las rutas /en", () => {
    const shell = visible(localizeShell(template, "en"));
    expect(shell).toContain('href="/en/tickets"');
    expect(shell).toContain("feelomove+ · Concerts and festivals");
    expect(shell).not.toContain("2026");
  });
});
