import { track } from "@/lib/track";
import { useState, memo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useTranslation } from "@/hooks/useTranslation";
import { useLanguage } from "@/contexts/LanguageContext";
import { COMPLIANCE } from "@/config/compliance";
import { CONSENT_TEXTS, subscribe } from "@/lib/newsletter";
import NewsletterFirstLayer from "@/components/NewsletterFirstLayer";

interface WaitlistFormProps {
  eventId: string;
}

/**
 * "Avísame cuando haya entradas". Dos consentimientos separados (RGPD):
 *  - aviso de este evento (lo que la persona pide; obligatorio para enviar)
 *  - newsletter (marketing; opcional y desmarcado)
 */
const WaitlistForm = memo(({ eventId }: WaitlistFormProps) => {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const lang = locale === "en" ? "en" : "es";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [waitlistOk, setWaitlistOk] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [needsConfirm, setNeedsConfirm] = useState(false);

  // Desactivado hasta tener los datos del titular (ver src/config/compliance.ts)
  if (!COMPLIANCE.newsletterEnabled) return null;

  const canSubmit = email.trim().length > 0 && waitlistOk;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus("loading");
    const r = await subscribe({
      email, locale: lang, source: "waitlist", eventId,
      name: name.trim() || null, waitlist: true, marketing,
    });
    if (r === "error" || r === "disabled") { setStatus("error"); return; }
    setNeedsConfirm(r === "pending_confirmation");
    setStatus("success");
    track("waitlist_signup", { event_id: eventId, lang: locale, newsletter: marketing });
  };

  if (status === "success") {
    return (
      <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 text-center">
        <p className="text-accent font-bold text-sm mb-1">✓ {t("¡Apuntado! Te avisaremos cuando las entradas estén disponibles.")}</p>
        {needsConfirm && (
          <p className="text-xs text-muted-foreground">
            {lang === "en"
              ? "To receive the newsletter, confirm with the button in the email we have just sent you."
              : "Para recibir la newsletter, confirma con el botón del email que te acabamos de enviar."}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          type="text"
          maxLength={100}
          placeholder={t("Tu nombre")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1"
          disabled={status === "loading"}
        />
        <Input
          type="email"
          required
          maxLength={255}
          autoComplete="email"
          placeholder={t("Tu email")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1"
          disabled={status === "loading"}
        />
      </div>

      <label className="flex items-start gap-2 cursor-pointer">
        <Checkbox
          checked={waitlistOk}
          onCheckedChange={(checked) => setWaitlistOk(checked === true)}
          disabled={status === "loading"}
          className="mt-0.5"
        />
        <span className="text-xs text-muted-foreground leading-snug">{CONSENT_TEXTS.waitlist[lang]}</span>
      </label>

      <label className="flex items-start gap-2 cursor-pointer">
        <Checkbox
          checked={marketing}
          onCheckedChange={(checked) => setMarketing(checked === true)}
          disabled={status === "loading"}
          className="mt-0.5"
        />
        <span className="text-xs text-muted-foreground leading-snug">
          {CONSENT_TEXTS.newsletter[lang]} {lang === "en" ? "(optional)" : "(opcional)"}
        </span>
      </label>

      <Button
        type="submit"
        disabled={!canSubmit || status === "loading"}
        className="bg-accent text-accent-foreground hover:bg-accent/90 font-bold whitespace-nowrap w-full sm:w-auto"
      >
        {t("Avísame cuando haya entradas")}
      </Button>

      {status === "error" && (
        <p className="text-xs text-destructive">
          {t("Algo ha fallado. Inténtalo de nuevo.")}
        </p>
      )}

      <NewsletterFirstLayer />
    </form>
  );
});

WaitlistForm.displayName = "WaitlistForm";

export default WaitlistForm;
