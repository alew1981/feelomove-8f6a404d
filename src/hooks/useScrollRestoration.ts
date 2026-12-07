import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const KEY_PREFIX = "fm_scroll:";
const MAX_WAIT_MS = 2500;

const read = (key: string): number | null => {
  try {
    const v = sessionStorage.getItem(KEY_PREFIX + key);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
};

const write = (key: string, y: number) => {
  try {
    sessionStorage.setItem(KEY_PREFIX + key, String(Math.round(y)));
  } catch {
    /* storage lleno o bloqueado: ignorar */
  }
};

/**
 * Navegación tipo app:
 * - Al volver atrás/adelante (POP) recupera la posición guardada de esa entrada del historial,
 *   esperando a que la página cargue lo suficiente.
 * - Al ir a una página nueva (PUSH/REPLACE) sube arriba, o al ancla (#id) si la URL la trae.
 */
export function useScrollRestoration() {
  const location = useLocation();
  const navType = useNavigationType();
  const prevPath = useRef<string | null>(null);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Guardar la posición de la entrada actual mientras se hace scroll
  useEffect(() => {
    const key = location.key;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        write(key, window.scrollY);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [location.key]);

  useLayoutEffect(() => {
    const samePage = prevPath.current === location.pathname;
    prevPath.current = location.pathname;
    // Cambiar filtros (?query con replace) no mueve la página
    if (navType === "REPLACE" && samePage) return;

    let raf = 0;
    const start = performance.now();

    if (navType === "POP") {
      const target = read(location.key);
      if (!target) {
        window.scrollTo(0, 0);
        return;
      }
      const tryRestore = () => {
        const maxY = document.documentElement.scrollHeight - window.innerHeight;
        if (maxY >= target || performance.now() - start > MAX_WAIT_MS) {
          window.scrollTo(0, Math.min(target, Math.max(maxY, 0)));
          return;
        }
        window.scrollTo(0, maxY);
        raf = window.requestAnimationFrame(tryRestore);
      };
      tryRestore();
      return () => window.cancelAnimationFrame(raf);
    }

    const id = location.hash ? decodeURIComponent(location.hash.slice(1)) : "";
    if (id) {
      const tryAnchor = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ block: "start" });
          return;
        }
        if (performance.now() - start < MAX_WAIT_MS) raf = window.requestAnimationFrame(tryAnchor);
      };
      window.scrollTo(0, 0);
      tryAnchor();
      return () => window.cancelAnimationFrame(raf);
    }

    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.key]);
}
