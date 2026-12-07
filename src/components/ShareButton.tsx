import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { track } from "@/lib/track";
import { useTranslation } from "@/hooks/useTranslation";

const IconShare = ({ className = "" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" />
  </svg>
);

interface ShareButtonProps {
  title: string;
  text?: string;
  /** Ruta o URL; por defecto la página actual */
  url?: string;
  /** Qué se comparte, para la medición (event, artist, city, country, festival) */
  contentType: string;
  className?: string;
  /** Clases extra del botón (colores, tamaño) */
  buttonClassName?: string;
  /** "icon": botón redondo; "pill": botón con texto */
  variant?: "icon" | "pill";
}

/**
 * Compartir: en móvil abre el menú nativo del teléfono (WhatsApp, Instagram, Telegram...).
 * Si el navegador no lo admite, muestra WhatsApp, Telegram, X, Facebook, email y "Copiar enlace".
 * Cada acción se mide con el evento "share" (method, content_type).
 */
const ShareButton = ({ title, text, url, contentType, className, buttonClassName, variant = "icon" }: ShareButtonProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  const fullUrl = (() => {
    const base = typeof window !== "undefined" ? window.location.origin : "https://feelomove.com";
    const raw = url ? (url.startsWith("http") ? url : `${base}${url}`) : typeof window !== "undefined" ? window.location.href.split("#")[0] : base;
    const u = new URL(raw);
    u.searchParams.set("utm_source", "share");
    return u.toString();
  })();
  const message = text ? `${text}` : title;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  const onClick = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: message, url: fullUrl });
        track("share", { method: "native", content_type: contentType });
      } catch { /* cancelado por el usuario */ }
      return;
    }
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    setOpen((o) => !o);
  };

  const enc = encodeURIComponent;
  const options = [
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${enc(`${message} ${fullUrl}`)}` },
    { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${enc(fullUrl)}&text=${enc(message)}` },
    { id: "x", label: "X", href: `https://twitter.com/intent/tweet?url=${enc(fullUrl)}&text=${enc(message)}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(fullUrl)}` },
    { id: "email", label: t("Email"), href: `mailto:?subject=${enc(title)}&body=${enc(`${message}\n${fullUrl}`)}` },
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      track("share", { method: "copy_link", content_type: contentType });
    } catch { /* sin permiso de portapapeles */ }
  };

  return (
    <div ref={ref} className={cn("relative inline-flex", className)}>
      <button
        type="button"
        onClick={onClick}
        aria-label={t("Compartir")}
        aria-expanded={open}
        className={cn(
          "inline-flex items-center justify-center gap-2 transition-colors",
          variant === "icon"
            ? "h-11 w-11 rounded-full bg-background/95 shadow text-foreground hover:bg-muted"
            : "h-11 px-4 rounded-full border border-border bg-card text-sm font-semibold hover:bg-muted",
          buttonClassName,
        )}
      >
        <IconShare className="h-5 w-5" />
        {variant === "pill" && <span>{t("Compartir")}</span>}
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ position: "fixed", top: pos.top, right: pos.right }}
          className="z-[60] w-52 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg p-1">
          {options.map((o) => (
            <a
              key={o.id}
              role="menuitem"
              href={o.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => { track("share", { method: o.id, content_type: contentType }); setOpen(false); }}
              className="flex items-center h-11 px-3 rounded-lg text-sm hover:bg-muted"
            >
              {o.label}
            </a>
          ))}
          <button type="button" role="menuitem" onClick={copy} className="w-full text-left flex items-center h-11 px-3 rounded-lg text-sm font-semibold hover:bg-muted">
            {copied ? t("¡Enlace copiado!") : t("Copiar enlace")}
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default ShareButton;
