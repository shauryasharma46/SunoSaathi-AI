import { useLang } from "../i18n";
import type { SpeechCapabilities } from "../speech/capabilities";

/** Visible, text-based status. Never claims voice works when it doesn't. */
export function CapabilityStatus({ caps }: { caps: SpeechCapabilities }) {
  const { t, lang } = useLang();
  const installHindi = lang !== "en" && caps.synthesis && !caps.hindiVoice;
  return (
    <div className="flex flex-col gap-2" data-testid="capability-status">
      {caps.limited ? (
        <section aria-live="polite" className="flex items-start gap-3 rounded-2xl bg-warn/10 p-3 ring-1 ring-warn/40">
          <span className="mt-0.5 shrink-0 rounded-md bg-warn px-2 py-0.5 text-sm font-bold uppercase tracking-wide text-black">{t.status.limited}</span>
          <div className="flex flex-col gap-1 text-base">
            {!caps.recognition && <p>{t.status.noRecognition}</p>}
            {!caps.voiceForLang && <p>{t.status.noVoice}</p>}
          </div>
        </section>
      ) : (
        <p className="flex items-center gap-2 text-base text-muted">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-ok" />
          {t.status.ready} · {t.status.fullVoice}
          {caps.voiceName ? ` · ${caps.voiceName}` : ""}
        </p>
      )}
      {installHindi && (
        <p role="note" className="rounded-2xl bg-warn/10 p-3 text-base ring-1 ring-warn/40" data-testid="install-hindi">
          {t.voice.noHindi}
        </p>
      )}
    </div>
  );
}
