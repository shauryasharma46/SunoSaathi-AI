import { useLang } from "../i18n";
import { Icon } from "./Icon";

interface Props {
  speechOn: boolean;
  captionsOnly: boolean;
  brightness: number;
  reminderCount: number;
  onSpeech: (on: boolean) => void;
  onCaptions: (on: boolean) => void;
  onResetBrightness: () => void;
  onContacts: () => void;
  onReminders: () => void;
  onVoiceSettings: () => void;
}

/** Interaction modes people can combine, plus contacts and reminders. */
export function SettingsBar(p: Props) {
  const { t } = useLang();
  const chip = "flex min-h-[3rem] items-center gap-2 rounded-full px-4 text-base font-semibold ring-1 ring-line";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" role="switch" aria-checked={p.speechOn && !p.captionsOnly} onClick={() => p.onSpeech(!(p.speechOn && !p.captionsOnly))} className={`${chip} ${p.speechOn && !p.captionsOnly ? "bg-brand text-brand-ink" : "bg-surface"}`}>
        <Icon name="speaker" className="h-5 w-5" />
        {t.settings.speech}: {p.speechOn && !p.captionsOnly ? t.settings.on : t.settings.off}
      </button>
      <button type="button" role="switch" aria-checked={p.captionsOnly} onClick={() => p.onCaptions(!p.captionsOnly)} className={`${chip} ${p.captionsOnly ? "bg-brand text-brand-ink" : "bg-surface"}`}>
        CC {t.settings.captionsOnly}
      </button>
      <button type="button" onClick={p.onVoiceSettings} className={`${chip} bg-surface`}>
        <Icon name="speaker" className="h-5 w-5" />
        {t.voice.settings}
      </button>
      <button type="button" onClick={p.onContacts} className={`${chip} bg-surface`}>
        <Icon name="contacts" className="h-5 w-5" />
        {t.settings.contacts}
      </button>
      <button type="button" onClick={p.onReminders} className={`${chip} bg-surface`}>
        <Icon name="reminder" className="h-5 w-5" />
        {t.settings.reminders} ({p.reminderCount})
      </button>
      {p.brightness < 1 && (
        <button type="button" onClick={p.onResetBrightness} className={`${chip} bg-surface`}>
          <Icon name="sun" className="h-5 w-5" />
          {t.settings.screen(Math.round(p.brightness * 100))} · {t.settings.resetScreen}
        </button>
      )}
    </div>
  );
}
