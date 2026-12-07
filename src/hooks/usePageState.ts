import { useCallback, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * useState que sobrevive a ir a otra página y volver atrás (por entrada del historial).
 * Sirve para "Ver más" en listados: al volver se ve la misma cantidad de tarjetas.
 */
export function usePageState<T>(name: string, initial: T) {
  const { key, pathname } = useLocation();
  const storageKey = `fm_state:${pathname}:${key}:${name}`;

  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          sessionStorage.setItem(storageKey, JSON.stringify(v));
        } catch {
          /* ignorar */
        }
        return v;
      });
    },
    [storageKey],
  );

  return [value, set] as const;
}
