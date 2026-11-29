import { useLang } from "../i18n";

/** Static tip (Settings) and a one-time, dismissible banner. Never changes any setting by itself. */
export function EarphoneTipText() {
  const { t } = useLang();
  return (
    <>
      <p>{t.settings.earphoneTip}</p>
      <p className="text-base text-muted">{t.settings.earphoneTipMac}</p>
    </>
  );
}

export function EarphoneTipCard() {
  const { t } = useLang();
  return (
    <section aria-labelledby="earphone-tip-title" data-testid="earphone-tip" className="flex flex-col gap-1 rounded-2xl bg-surface p-4 text-lg ring-1 ring-line">
      <h3 id="earphone-tip-title" className="font-bold">
        {t.settings.earphoneTipTitle}
      </h3>
      <EarphoneTipText />
    </section>
  );
}

interface BannerProps {
  device: string;
  speechOn: boolean;
  onDismiss: () => void;
  onSpeechOff: () => void;
}

export function EarphoneBanner({ device, speechOn, onDismiss, onSpeechOff }: BannerProps) {
  const { t } = useLang();
  return (
    <section
      role="region"
      aria-labelledby="earphone-banner-title"
      data-testid="earphone-banner"
      className="flex flex-col gap-2 rounded-2xl bg-surface p-4 text-lg ring-2 ring-warn"
    >
      <h2 id="earphone-banner-title" className="break-words font-bold">
        {t.settings.btDetected(device)}
      </h2>
      <EarphoneTipText />
      <div className="flex flex-wrap gap-2 pt-1">
        {speechOn && (
          <button type="button" onClick={onSpeechOff} className="min-h-[3.5rem] grow rounded-2xl px-4 font-semibold ring-2 ring-line">
            {t.settings.btSpeechOff}
          </button>
        )}
        <button type="button" onClick={onDismiss} className="min-h-[3.5rem] grow rounded-2xl bg-brand px-4 font-bold text-brand-ink">
          {t.settings.btOk}
        </button>
      </div>
    </section>
  );
}
