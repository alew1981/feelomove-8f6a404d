import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import { track } from "@/lib/track";

/**
 * Barra de navegación inferior para móvil (< md). Fase 2 del rediseño mobile-first.
 * No se muestra en la página de evento: ahí la parte de abajo es para la barra de compra.
 */
interface MobileTabBarProps {
  onSearch: () => void;
}

const Icon = ({ d, className = "" }: { d: string; className?: string }) => (
  <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
  concerts: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  festivals: "M4 21 12 3l8 18M7.5 13.5h9",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4",
  city: "M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

const MobileTabBar = ({ onSearch }: MobileTabBarProps) => {
  const { t, localePath, locale } = useTranslation();

  // Reserva sitio abajo para que la barra no tape el final de la página
  useEffect(() => {
    document.body.classList.add("has-mobile-tabbar");
    return () => document.body.classList.remove("has-mobile-tabbar");
  }, []);

  const item = "flex flex-col items-center justify-center gap-0.5 h-14 text-xs font-semibold";
  // Medición: qué botón de la barra se toca (para decidir si se queda, se esconde o cambia)
  const tap = (tab: string) => () => track("click_tabbar", { tab, path: window.location.pathname });
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(item, isActive ? "text-accent" : "text-background/85");

  return (
    <nav
      aria-label={t('Navegación principal')}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-foreground border-t border-background/10 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        <NavLink to={localePath('/')} end className={linkClass} onClick={tap("home")}>
          <Icon d={ICONS.home} className="h-6 w-6" />
          {t('Inicio')}
        </NavLink>
        <NavLink to={localePath('/conciertos')} className={linkClass} onClick={tap("conciertos")}>
          <Icon d={ICONS.concerts} className="h-6 w-6" />
          {t('Conciertos')}
        </NavLink>
        <NavLink to={localePath('/festivales')} className={linkClass} onClick={tap("festivales")}>
          <Icon d={ICONS.festivals} className="h-6 w-6" />
          {t('Festivales')}
        </NavLink>
        <button type="button" onClick={() => { tap("buscar")(); onSearch(); }} className={cn(item, "text-background/85")}>
          <Icon d={ICONS.search} className="h-6 w-6" />
          {t('Buscar')}
        </button>
        {/* Antes "Favoritos": 0 visitas a /favoritos en 60 días (25/12). Siguen en el menú y en cada ficha. */}
        <NavLink to={localePath('/destinos')} className={linkClass} onClick={tap("ciudades")}>
          <Icon d={ICONS.city} className="h-6 w-6" />
          {locale === 'en' ? 'Cities' : 'Ciudades'}
        </NavLink>
      </div>
    </nav>
  );
};

export default MobileTabBar;
