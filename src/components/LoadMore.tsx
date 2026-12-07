import { useEffect } from "react";
import { useInView } from "react-intersection-observer";
import { useTranslation } from "@/hooks/useTranslation";

interface LoadMoreProps {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  /** Cargar solo al llegar al final (scroll infinito). El botón queda siempre como respaldo. */
  auto?: boolean;
}

/**
 * Carga la siguiente página al llegar al final de la lista (scroll infinito) y deja
 * un botón "Ver más" como respaldo: accesible, sirve sin scroll y permite llegar al pie.
 */
const LoadMore = ({ hasMore, loading, onLoadMore, auto = true }: LoadMoreProps) => {
  const { t } = useTranslation();
  const { ref, inView } = useInView({ rootMargin: "400px 0px" });

  useEffect(() => {
    if (auto && inView && hasMore && !loading) onLoadMore();
  }, [auto, inView, hasMore, loading, onLoadMore]);

  if (!hasMore) return null;
  return (
    <div ref={ref} className="flex justify-center py-8">
      <button
        type="button"
        onClick={onLoadMore}
        disabled={loading}
        className="h-11 px-6 rounded-full border border-border bg-card text-sm font-semibold hover:border-muted-foreground/50 disabled:opacity-60"
      >
        {loading ? t("Cargando...") : t("Ver más")}
      </button>
    </div>
  );
};

export default LoadMore;
