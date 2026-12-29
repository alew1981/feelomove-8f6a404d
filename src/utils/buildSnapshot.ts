/**
 * Copia estática de los datos para el build (prerender y sitemap): lee public/snapshot del repo.
 * Con copia, el build no hace ni una petición a Supabase. Sin copia, usa la red como antes.
 */
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { StaticApi, type SnapshotManifest } from "../lib/staticRest";
import { STATIC_RPCS } from "../lib/staticRpc";

export const SNAPSHOT_DIR = resolve(process.cwd(), "public", "snapshot");

const readJson = <T,>(path: string): T => JSON.parse(readFileSync(resolve(SNAPSHOT_DIR, path), "utf8")) as T;

export const hasBuildSnapshot = (): boolean => existsSync(resolve(SNAPSHOT_DIR, "manifest.json"));

export const buildSnapshotApi = new StaticApi(
  {
    manifest: async () => readJson<SnapshotManifest>("manifest.json"),
    file: async (path) => readJson(path),
  },
  STATIC_RPCS,
);

export const buildFetch: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.includes("/rest/v1/") && hasBuildSnapshot()) return buildSnapshotApi.fetch(input, init);
  return fetch(input, init);
};
