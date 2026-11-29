import type { ReactNode } from "react";
import { useLang } from "../i18n";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { ModeControls } from "./ModeControls";
import { EarphoneTipCard } from "./EarphoneTip";
import type { Profile } from "../state/profile";

interface Props {
  speechOn: boolean;
  captionsOnly: boolean;
  profile: Profile;
  onProfile: (patch: Partial<Profile>) => void;
  onRerunSetup: () => void;
  brightness: number;
  reminderCount: number;
  onSpeech: (on: boolean) => void;
  onResetBrightness: () => void;
  onContacts: () => void;
  onReminders: () => void;
  onClose: () => void;
  /** The voice settings panel. */
  children: ReactNode;
}

/** Everything that is not a daily task: modes, contacts, reminders, voice. */
export function SettingsSheet(p: Props) {
  const { t } = useLang();
  const speaking = p.speechOn && !p.captionsOnly;
  const row = "flex min-h-[3.75rem] w-full items-center justify-between gap-3 rounded-2xl bg-surface px-4 text-lg font-semibold ring-1 ring-line";
  return (
    <Sheet title={t.menu.settings} closeLabel={t.menu.close} onClose={p.onClose} testId="settings">
      <button
        type="button"
        role="switch"
        aria-checked={speaking}
        aria-labelledby="speech-label"
        aria-describedby="speech-desc"
        onClick={() => p.onSpeech(!speaking)}
        className={`${row} flex-wrap py-3`}
      >
        <span id="speech-label" className="flex items-center gap-2">
          <Icon name="speaker" className="h-6 w-6" />
          {t.settings.speech}
        </span>
        <span className={`rounded-full px-3 py-1 text-base ${speaking ? "bg-brand text-brand-ink" : "bg-bg"}`}>{speaking ? t.settings.on : t.settings.off}</span>
        <span id="speech-desc" className="w-full text-left text-base font-normal">
          {t.settings.speechDesc}
        </span>
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={p.profile.earphone}
        aria-labelledby="earphone-label"
        aria-describedby="earphone-desc"
        onClick={() => p.onProfile({ earphone: !p.profile.earphone })}
        className={`${row} flex-wrap py-3`}
        data-testid="earphone-switch"
      >
        <span id="earphone-label" className="flex items-center gap-2">
          <Icon name="speaker" className="h-6 w-6" />
          {t.settings.earphone}
        </span>
        <span className={`rounded-full px-3 py-1 text-base ${p.profile.earphone ? "bg-brand text-brand-ink" : "bg-bg"}`}>{p.profile.earphone ? t.settings.on : t.settings.off}</span>
        <span id="earphone-desc" className="w-full text-left text-base font-normal">
          {t.settings.earphoneDesc}
        </span>
      </button>
      <EarphoneTipCard />
      <button type="button" onClick={p.onContacts} className={row}>
        <span className="flex items-center gap-2">
          <Icon name="contacts" className="h-6 w-6" />
          {t.settings.contacts}
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <button type="button" onClick={p.onReminders} className={row}>
        <span className="flex items-center gap-2">
          <Icon name="reminder" className="h-6 w-6" />
          {t.settings.reminders} ({p.reminderCount})
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {p.brightness < 1 && (
        <button type="button" onClick={p.onResetBrightness} className={row}>
          <span className="flex items-center gap-2">
            <Icon name="sun" className="h-6 w-6" />
            {t.settings.screen(Math.round(p.brightness * 100))}
          </span>
          <span className="text-base">{t.settings.resetScreen}</span>
        </button>
      )}
      <h3 className="pt-2 text-xl font-bold">{t.modes.step2.replace(/^\d+\.\s*/, "")}</h3>
      <ModeControls profile={p.profile} onChange={p.onProfile} />
      <button type="button" onClick={p.onRerunSetup} className={row}>
        {t.modes.rerun}
        <span aria-hidden="true">›</span>
      </button>
      {p.children}
      <p className="pt-2 text-sm text-muted">{t.footerHonesty}</p>
    </Sheet>
  );
}
