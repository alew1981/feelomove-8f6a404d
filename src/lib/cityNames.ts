/**
 * Nombres de ciudades europeas en español (lista de Contenido, 2026-12-08).
 * Solo cambia lo que se ENSEÑA en español: los valores de los filtros, las consultas
 * y los slugs siguen con el nombre de la BD.
 */
const ES: Record<string, string> = {
  amsterdam: "Ámsterdam",
  prague: "Praga", praha: "Praga",
  warsaw: "Varsovia", warszawa: "Varsovia",
  berlin: "Berlín",
  hamburg: "Hamburgo",
  brussels: "Bruselas", bruxelles: "Bruselas", brussel: "Bruselas",
  stockholm: "Estocolmo",
  antwerp: "Amberes", antwerpen: "Amberes",
  cologne: "Colonia", köln: "Colonia", koln: "Colonia",
  munich: "Múnich", münchen: "Múnich", munchen: "Múnich",
  göteborg: "Gotemburgo", goteborg: "Gotemburgo", gothenburg: "Gotemburgo",
  krakow: "Cracovia", kraków: "Cracovia",
  rotterdam: "Róterdam",
  ghent: "Gante", gent: "Gante",
  trier: "Tréveris",
  "frankfurt am main": "Fráncfort", frankfurt: "Fráncfort",
  nürnberg: "Núremberg", nurnberg: "Núremberg", nuremberg: "Núremberg",
  milan: "Milán", milano: "Milán",
  wroclaw: "Breslavia", wrocław: "Breslavia",
  rome: "Roma",
  "den haag": "La Haya", "the hague": "La Haya",
  dresden: "Dresde",
  łódź: "Lodz", lodz: "Lodz",
  lisbon: "Lisboa",
  copenhagen: "Copenhague", københavn: "Copenhague",
  vienna: "Viena", wien: "Viena",
  london: "Londres",
  paris: "París",
};

/** Nombre de ciudad para enseñar: en español usa el nombre en español si lo hay */
export function cityLabel(name: string | null | undefined, locale: string = "es"): string {
  const n = (name || "").trim();
  if (!n || locale !== "es") return n;
  return ES[n.toLowerCase()] ?? n;
}
