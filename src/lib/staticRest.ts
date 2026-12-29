/**
 * Mini PostgREST sobre una copia estática de los datos (public/snapshot).
 *
 * Por qué: el 28/12/2026 Supabase cortó la API (402, cuota de tráfico del plan gratis) y la web
 * se quedó sin eventos. En lugar de reescribir cada consulta, el cliente de Supabase usa este
 * `fetch`: las lecturas GET /rest/v1/<tabla>?... y POST /rest/v1/rpc/<fn> se resuelven con los
 * JSON publicados junto a la web. Así ni las visitas ni los bots gastan cuota.
 *
 * Soporta lo que usa la web: select (columnas), eq/neq/gt/gte/lt/lte/like/ilike/match/imatch/
 * in/is/cs, not.<op>, or=(...), order, offset/limit, count=exact (Prefer) + HEAD, y
 * Accept: application/vnd.pgrst.object+json (single/maybeSingle).
 */

export type Row = Record<string, unknown>;

export interface TableSpec {
  /** Archivo con la tabla entera (tablas pequeñas) */
  file?: string;
  /** Tabla partida por una columna: <dir>/<n>.json, n = shardOf(valor, shards) */
  shardKey?: string;
  shards?: number;
  dir?: string;
  /** Versión ligera de la tabla entera con estas columnas (para consultas sin la clave) */
  index?: string;
  indexColumns?: string[];
}

export interface SnapshotManifest {
  generated_at: string;
  tables: Record<string, TableSpec>;
}

export interface SnapshotLoader {
  manifest(): Promise<SnapshotManifest>;
  /** Devuelve el JSON (array de filas) de una ruta relativa a la carpeta snapshot */
  file(path: string): Promise<Row[]>;
}

export type RpcImpl = (args: Record<string, unknown>, api: StaticApi) => Promise<unknown>;

/** Hash estable (FNV-1a) para repartir claves entre archivos; el script de empaquetado usa el mismo */
export function shardOf(value: unknown, shards: number): number {
  const s = String(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % shards;
}

// ---------- Filtros ----------

type Cond =
  | { kind: "op"; col: string; op: string; val: string; neg: boolean }
  | { kind: "or" | "and"; items: Cond[]; neg: boolean };

/** Separa por comas fuera de paréntesis, llaves y comillas */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quoted = false;
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' && s[i - 1] !== "\\") quoted = !quoted;
    if (!quoted) {
      if (c === "(" || c === "{") depth++;
      if (c === ")" || c === "}") depth--;
      if (c === "," && depth === 0) {
        out.push(cur);
        cur = "";
        continue;
      }
    }
    cur += c;
  }
  if (cur) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function parseOpValue(col: string, expr: string): Cond {
  let neg = false;
  let rest = expr;
  if (rest.startsWith("not.")) {
    neg = true;
    rest = rest.slice(4);
  }
  const dot = rest.indexOf(".");
  const op = dot === -1 ? rest : rest.slice(0, dot);
  const val = dot === -1 ? "" : rest.slice(dot + 1);
  return { kind: "op", col, op, val, neg };
}

/** "a.eq.1,b.ilike.*x*,and(c.gt.2,d.lt.3)" → condiciones */
function parseLogic(inner: string): Cond[] {
  return splitTop(inner).map((part) => {
    let neg = false;
    let p = part;
    if (p.startsWith("not.")) {
      neg = true;
      p = p.slice(4);
    }
    const m = /^(or|and)\((.*)\)$/s.exec(p);
    if (m) return { kind: m[1] as "or" | "and", items: parseLogic(m[2]), neg };
    const dot = p.indexOf(".");
    return parseOpValue(p.slice(0, dot), (neg ? "not." : "") + p.slice(dot + 1));
  });
}

const unquote = (v: string) => (v.length >= 2 && v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/\\"/g, '"') : v);

const ISO = /^\d{4}-\d{2}-\d{2}([T ][\d:.]+(Z|[+-]\d{2}(:?\d{2})?)?)?$/;

function compare(a: unknown, b: string): number {
  if (a === null || a === undefined) return NaN;
  if (typeof a === "number") return a - Number(b);
  if (typeof a === "boolean") return Number(a) - Number(b === "true");
  const sa = String(a);
  if (ISO.test(sa) && ISO.test(b)) {
    const ta = Date.parse(sa.replace(" ", "T"));
    const tb = Date.parse(b.replace(" ", "T"));
    if (!isNaN(ta) && !isNaN(tb)) return ta - tb;
  }
  if (sa !== "" && b !== "" && !isNaN(Number(sa)) && !isNaN(Number(b))) return Number(sa) - Number(b);
  return sa < b ? -1 : sa > b ? 1 : 0;
}

function likeToRegex(pattern: string, flags: string): RegExp {
  const esc = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[%*]/g, ".*").replace(/_/g, ".");
  return new RegExp(`^${esc}$`, flags + "s");
}

function parseList(v: string): string[] {
  const inner = v.replace(/^[({]/, "").replace(/[)}]$/, "");
  return splitTop(inner).map(unquote);
}

const regexCache = new Map<string, RegExp>();
function cachedRegex(src: string, flags: string): RegExp {
  const k = flags + "\u0000" + src;
  let r = regexCache.get(k);
  if (!r) {
    try {
      r = new RegExp(src, flags);
    } catch {
      r = /$^/;
    }
    regexCache.set(k, r);
  }
  return r;
}

function testOp(row: Row, c: Extract<Cond, { kind: "op" }>): boolean {
  const v = row[c.col];
  const val = unquote(c.val);
  let r: boolean;
  switch (c.op) {
    case "eq":
      r = v !== null && v !== undefined && compare(v, val) === 0;
      break;
    case "neq":
      r = v !== null && v !== undefined && compare(v, val) !== 0;
      break;
    case "gt":
      r = compare(v, val) > 0;
      break;
    case "gte":
      r = compare(v, val) >= 0;
      break;
    case "lt":
      r = compare(v, val) < 0;
      break;
    case "lte":
      r = compare(v, val) <= 0;
      break;
    case "like":
      r = typeof v === "string" && likeToRegex(val, "").test(v);
      break;
    case "ilike":
      r = typeof v === "string" && likeToRegex(val, "i").test(v);
      break;
    case "match":
      r = typeof v === "string" && cachedRegex(val, "").test(v);
      break;
    case "imatch":
      r = typeof v === "string" && cachedRegex(val, "i").test(v);
      break;
    case "in": {
      const list = parseList(val);
      r = v !== null && v !== undefined && list.some((x) => compare(v, x) === 0);
      break;
    }
    case "is":
      r = val === "null" ? v === null || v === undefined : val === "true" ? v === true : val === "false" ? v === false : false;
      break;
    case "cs": {
      const want = parseList(val);
      r = Array.isArray(v) && want.every((w) => (v as unknown[]).some((x) => String(x) === w));
      break;
    }
    case "ov": {
      const want = parseList(val);
      r = Array.isArray(v) && want.some((w) => (v as unknown[]).some((x) => String(x) === w));
      break;
    }
    default:
      r = true; // operador desconocido: no filtrar antes que romper la página
  }
  // En SQL, NOT sobre NULL sigue siendo NULL (fila fuera), salvo "is"
  if (c.neg) return c.op === "is" ? !r : v === null || v === undefined ? false : !r;
  return r;
}

function test(row: Row, c: Cond): boolean {
  if (c.kind === "op") return testOp(row, c);
  const r = c.kind === "or" ? c.items.some((i) => test(row, i)) : c.items.every((i) => test(row, i));
  return c.neg ? !r : r;
}

// ---------- Consulta ----------

export interface ParsedQuery {
  table: string;
  columns: string[] | null; // null = *
  conds: Cond[];
  order: { col: string; asc: boolean; nullsFirst: boolean }[];
  offset: number;
  limit: number | null;
}

function parseSelect(sel: string | null): string[] | null {
  if (!sel) return null;
  const cols = splitTop(sel).map((c) => c.trim());
  if (cols.includes("*")) return null;
  // Alias "alias:col" y casts "col::text": nos quedamos con el nombre de la columna
  return cols.map((c) => c.split("::")[0]).map((c) => (c.includes(":") ? c : c));
}

export function parseQuery(table: string, params: URLSearchParams): ParsedQuery {
  const conds: Cond[] = [];
  let columns: string[] | null = null;
  let order: ParsedQuery["order"] = [];
  let offset = 0;
  let limit: number | null = null;
  params.forEach((value, key) => {
    if (key === "select") columns = parseSelect(value);
    else if (key === "order")
      order = splitTop(value).map((o) => {
        const parts = o.split(".");
        return { col: parts[0], asc: !parts.includes("desc"), nullsFirst: parts.includes("nullsfirst") };
      });
    else if (key === "offset") offset = Number(value) || 0;
    else if (key === "limit") limit = Number(value);
    else if (key === "or" || key === "and" || key === "not.or" || key === "not.and") {
      const neg = key.startsWith("not.");
      const kind = (neg ? key.slice(4) : key) as "or" | "and";
      conds.push({ kind, items: parseLogic(value.replace(/^\(/, "").replace(/\)$/, "")), neg });
    } else conds.push(parseOpValue(key, value));
  });
  return { table, columns, conds, order, offset, limit };
}

function project(row: Row, columns: string[] | null): Row {
  if (!columns) return row;
  const out: Row = {};
  for (const c of columns) {
    const [alias, col] = c.includes(":") ? c.split(":") : [c, c];
    out[alias] = row[col] === undefined ? null : row[col];
  }
  return out;
}

function sortRows(rows: Row[], order: ParsedQuery["order"]): Row[] {
  if (!order.length) return rows;
  return [...rows].sort((a, b) => {
    for (const o of order) {
      const va = a[o.col];
      const vb = b[o.col];
      const na = va === null || va === undefined;
      const nb = vb === null || vb === undefined;
      if (na || nb) {
        if (na && nb) continue;
        // Por defecto en Postgres: NULLS LAST en asc, NULLS FIRST en desc
        const nullFirst = o.nullsFirst || !o.asc;
        return na ? (nullFirst ? -1 : 1) : nullFirst ? 1 : -1;
      }
      const c = compare(va, String(vb));
      if (c !== 0 && !isNaN(c)) return o.asc ? c : -c;
    }
    return 0;
  });
}

export class StaticApi {
  private cache = new Map<string, Promise<Row[]>>();
  private manifestP: Promise<SnapshotManifest> | null = null;

  constructor(private loader: SnapshotLoader, private rpcs: Record<string, RpcImpl> = {}) {}

  manifest(): Promise<SnapshotManifest> {
    if (!this.manifestP) this.manifestP = this.loader.manifest();
    return this.manifestP;
  }

  private file(path: string): Promise<Row[]> {
    let p = this.cache.get(path);
    if (!p) {
      p = this.loader.file(path).catch(() => [] as Row[]);
      this.cache.set(path, p);
    }
    return p;
  }

  /** Filas candidatas: la tabla entera, solo los archivos de las claves pedidas, o el índice ligero */
  async rows(q: ParsedQuery): Promise<Row[] | null> {
    const m = await this.manifest();
    const spec = m.tables[q.table];
    if (!spec) return null;
    if (spec.file) return this.file(spec.file);
    if (spec.shardKey && spec.shards && spec.dir) {
      const keyConds = q.conds.filter(
        (c): c is Extract<Cond, { kind: "op" }> => c.kind === "op" && !c.neg && c.col === spec.shardKey && (c.op === "eq" || c.op === "in"),
      );
      if (keyConds.length) {
        const values = keyConds[0].op === "eq" ? [unquote(keyConds[0].val)] : parseList(keyConds[0].val);
        const shardIds = [...new Set(values.map((v) => shardOf(v, spec.shards!)))];
        const parts = await Promise.all(shardIds.map((n) => this.file(`${spec.dir}/${n}.json`)));
        return parts.flat();
      }
      const needed = [
        ...(q.columns || ["*"]),
        ...q.order.map((o) => o.col),
        ...q.conds.flatMap(function cols(c: Cond): string[] {
          return c.kind === "op" ? [c.col] : c.items.flatMap(cols);
        }),
      ];
      if (spec.index && spec.indexColumns && needed.every((c) => spec.indexColumns!.includes(c.includes(":") ? c.split(":")[1] : c)))
        return this.file(spec.index);
      // Sin clave ni índice suficiente: todas las partes (solo debería pasar en el build)
      const parts = await Promise.all(Array.from({ length: spec.shards }, (_, n) => this.file(`${spec.dir}/${n}.json`)));
      return parts.flat();
    }
    return [];
  }

  async select(q: ParsedQuery): Promise<{ rows: Row[]; total: number } | null> {
    const all = await this.rows(q);
    if (!all) return null;
    const filtered = all.filter((r) => q.conds.every((c) => test(r, c)));
    const sorted = sortRows(filtered, q.order);
    const end = q.limit === null ? undefined : q.offset + q.limit;
    return { rows: sorted.slice(q.offset, end).map((r) => project(r, q.columns)), total: filtered.length };
  }

  /** Para implementar RPC: consulta con la misma sintaxis que la URL */
  async query(table: string, params: Record<string, string>): Promise<Row[]> {
    const res = await this.select(parseQuery(table, new URLSearchParams(params)));
    return res ? res.rows : [];
  }

  /** fetch compatible con supabase-js */
  fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = (init?.method || (typeof input === "object" && "method" in input ? input.method : "GET") || "GET").toUpperCase();
    const headers = new Headers(init?.headers || (typeof input === "object" && "headers" in input ? input.headers : undefined));
    const m = /\/rest\/v1\/(rpc\/)?([^/?]+)/.exec(url.pathname);
    const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
      new Response(method === "HEAD" ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...extra } });
    if (!m) return json({ message: "static snapshot: solo lectura" }, 503);

    if (m[1]) {
      const impl = this.rpcs[m[2]];
      if (!impl) return json({ message: `rpc ${m[2]} no disponible en la copia estática` }, 404);
      let args: Record<string, unknown> = {};
      try {
        args = init?.body ? JSON.parse(String(init.body)) : Object.fromEntries(url.searchParams);
      } catch {
        /* sin argumentos */
      }
      return json(await impl(args, this));
    }
    if (method !== "GET" && method !== "HEAD") return json({ message: "static snapshot: solo lectura" }, 503);

    const q = parseQuery(m[2], url.searchParams);
    const res = await this.select(q);
    if (!res) return json({ code: "42P01", message: `relation "${m[2]}" no está en la copia estática` }, 404);
    const extra: Record<string, string> = {};
    if ((headers.get("Prefer") || "").includes("count=")) {
      const from = q.offset;
      const to = res.rows.length ? from + res.rows.length - 1 : from;
      extra["Content-Range"] = `${res.rows.length ? `${from}-${to}` : "*"}/${res.total}`;
    }
    if ((headers.get("Accept") || "").includes("vnd.pgrst.object")) {
      if (res.rows.length !== 1)
        return json({ code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${res.rows.length} rows` }, 406, extra);
      return json(res.rows[0], 200, extra);
    }
    return json(res.rows, 200, extra);
  };
}
