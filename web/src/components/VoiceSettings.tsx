import { useLang } from "../i18n";
import { selectableVoices } from "../speech/capabilities";

interface Props {
  voices: SpeechSynthesisVoice[];
  current: SpeechSynthesisVoice | null;
  preferredURI: string | null;
  rate: number;
  hindiVoice: boolean;
  onVoice: (uri: string | null) => void;
  onRate: (rate: number) => void;
  onPreview: () => void;
  onClose?: () => void;
}

/** Choose a voice, change speed, preview. Honest notice when no Hindi voice is installed. */
export function VoiceSettings({ voices, current, preferredURI, rate, hindiVoice, onVoice, onRate, onPreview, onClose }: Props) {
  const { t, lang } = useLang();
  const options = selectableVoices(voices);
  return (
    <section aria-labelledby="voice-settings-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line" data-testid="voice-settings">
      <div className="flex items-center justify-between gap-2">
        <h3 id="voice-settings-title" className="text-xl font-bold">
          {t.voice.settings}
        </h3>
        {onClose && (
          <button type="button" onClick={onClose} className="min-h-[3rem] rounded-xl px-4 font-semibold ring-1 ring-line">
            {t.voice.close}
          </button>
        )}
      </div>

      {lang !== "en" && !hindiVoice && (
        <p role="note" className="rounded-xl bg-warn/15 p-3 text-base ring-1 ring-warn/50" data-testid="no-hindi-voice">
          {t.voice.noHindi}
        </p>
      )}

      <label className="flex flex-col gap-1 text-lg font-semibold">
        {t.voice.voiceLabel}
        <select
          value={preferredURI ?? ""}
          onChange={(e) => onVoice(e.target.value || null)}
          className="min-h-[3.25rem] rounded-xl bg-bg px-3 font-normal ring-2 ring-muted"
        >
          <option value="">
            {t.voice.auto}
            {current && !preferredURI ? ` — ${current.name}` : ""}
          </option>
          {options.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-lg font-semibold">
        {t.voice.speed}: {rate.toFixed(2)}×
        <input type="range" min={0.7} max={1.3} step={0.05} value={rate} onChange={(e) => onRate(Number(e.target.value))} className="h-10 accent-[rgb(var(--brand))]" />
      </label>

      <button type="button" onClick={onPreview} disabled={!current} className="min-h-[3.5rem] rounded-2xl bg-brand text-lg font-bold text-brand-ink disabled:opacity-50">
        {t.voice.preview}
      </button>
    </section>
  );
}
