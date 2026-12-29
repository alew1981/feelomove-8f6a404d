/**
 * Copia estática de los datos en el navegador: los JSON de /snapshot/ se piden a la propia web
 * (Lovable hosting) y nunca a Supabase. Ver staticRest.ts.
 */
import { StaticApi, type SnapshotManifest } from "./staticRest";
import { STATIC_RPCS } from "./staticRpc";

export const SNAPSHOT_BASE = "/snapshot";

const getJson = async <T,>(path: string): Promise<T> => {
  const res = await globalThis.fetch(`${SNAPSHOT_BASE}/${path}`, { cache: "force-cache" });
  if (!res.ok) throw new Error(`snapshot ${path}: ${res.status}`);
  return res.json() as Promise<T>;
};

export const browserSnapshotApi = new StaticApi(
  {
    manifest: () => getJson<SnapshotManifest>("manifest.json"),
    file: (path) => getJson(path),
  },
  STATIC_RPCS,
);

/** Fecha de la copia (para el aviso de precios). null si no hay copia. */
export async function snapshotDate(): Promise<string | null> {
  try {
    return (await browserSnapshotApi.manifest()).generated_at || null;
  } catch {
    return null;
  }
}

let snapshotAvailable: Promise<boolean> | null = null;
const hasSnapshot = () =>
  (snapshotAvailable ??= browserSnapshotApi.manifest().then(
    (m) => !!m && !!m.tables,
    () => false,
  ));

/**
 * fetch para el cliente de Supabase: si la web lleva copia estática, TODAS las lecturas salen de ella
 * (cero tráfico a Supabase). Sin copia (desarrollo local), va a la red como siempre.
 */
export const snapshotFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.includes("/rest/v1/") && (await hasSnapshot())) return browserSnapshotApi.fetch(input, init);
  return globalThis.fetch(input, init);
};
