import { useLang } from "../i18n";
import type { SpeechCapabilities } from "../speech/capabilities";

/** Visible, text-based status. Never claims voice works when the probe says it doesn't. */
export function CapabilityStatus({ caps }: { caps: SpeechCapabilities }) {
  const { t } = useLang();
  const reasons: string[] = [];
  if (!caps.recognition) reasons.push(t.limitedReasonNoRecognition);
  if (!caps.voiceForLang) reasons.push(t.limitedReasonNoVoice);

  return (
    <section
      aria-live="polite"
      aria-label={caps.limited ? t.statusLimited : t.statusReady}
      className={`flex items-start gap-3 rounded-2xl p-4 ring-1 ${
        caps.limited ? "bg-warn/10 ring-warn/40" : "bg-ok/10 ring-ok/40"
      }`}
      data-testid="capability-status"
    >
      <span
        aria-hidden="true"
        className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full ${caps.limited ? "bg-warn" : "bg-ok"}`}
      />
      <div className="flex flex-col gap-1">
        <p className="text-lg font-bold">
          {caps.limited ? (
            <span className="rounded-md bg-warn px-2 py-0.5 text-sm uppercase tracking-wide text-black">{t.statusLimited}</span>
          ) : (
            t.statusReady
          )}
        </p>
        {caps.limited ? (
          reasons.map((r) => (
            <p key={r} className="text-base text-ink">
              {r}
            </p>
          ))
        ) : (
          <p className="text-base text-muted">{t.fullVoice}</p>
        )}
      </div>
    </section>
  );
}
