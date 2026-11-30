import { useState } from "react";
import { useLang } from "../i18n";
import { selectableVoices } from "../speech/capabilities";
import { isRemote } from "../speech/voices";

interface Props {
  /** Every voice the browser reports (for the debug list). */
  voices: SpeechSynthesisVoice[];
  current: SpeechSynthesisVoice | null;
  /** Voice chosen for the current language, or null for automatic. */
  preferredURI: string | null;
  preferLocal: boolean;
  rate: number;
  hindiVoice: boolean;
  onVoice: (uri: string | null) => void;
  onPreferLocal: (on: boolean) => void;
  onRate: (rate: number) => void;
  onPreview: () => void;
  onClose?: () => void;
}

/**
 * Voice section: choose a voice for the current language (on-device or online),
 * prefer local voices, speed, test, and an Advanced list of every voice the browser reports.
 */
export function VoiceSettings(p: Props) {
  const { t, lang } = useLang();
  const [showAll, setShowAll] = useState(false);
  const options = selectableVoices(p.voices, lang, p.preferLocal);
  const kind = (v: SpeechSynthesisVoice) => (isRemote(v) ? t.voice.remote : t.voice.local);
  return (
    <section aria-labelledby="voice-settings-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line" data-testid="voice-settings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="voice-settings-title" className="text-xl font-bold">
          {t.voice.settings}
        </h3>
        {p.onClose && (
          <button type="button" onClick={p.onClose} className="min-h-[3rem] rounded-xl px-4 font-semibold ring-1 ring-line">
            {t.voice.close}
          </button>
        )}
      </div>

      {lang !== "en" && !p.hindiVoice && (
        <p role="note" className="rounded-xl bg-warn/15 p-3 text-base ring-1 ring-warn/50" data-testid="no-hindi-voice">
          {t.voice.noHindi}
        </p>
      )}

      <label className="flex flex-col gap-1 text-lg font-semibold">
        {t.voice.voiceLabel}
        <select
          value={p.preferredURI ?? ""}
          onChange={(e) => p.onVoice(e.target.value || null)}
          className="min-h-[3.25rem] min-w-0 rounded-xl bg-bg px-3 font-normal ring-2 ring-muted"
        >
          <option value="">
            {t.voice.auto}
            {p.current && !p.preferredURI ? ` — ${p.current.name}` : ""}
          </option>
          {options.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name} ({v.lang}, {kind(v)})
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        role="switch"
        aria-checked={p.preferLocal}
        aria-labelledby="prefer-local-label"
        aria-describedby="prefer-local-desc"
        onClick={() => p.onPreferLocal(!p.preferLocal)}
        className="flex min-h-[3.75rem] w-full flex-wrap items-center justify-between gap-3 rounded-2xl bg-bg px-4 py-3 text-lg font-semibold ring-1 ring-line"
        data-testid="prefer-local"
      >
        <span id="prefer-local-label">{t.voice.preferLocal}</span>
        <span className={`rounded-full px-3 py-1 text-base ${p.preferLocal ? "bg-brand text-brand-ink" : "bg-surface"}`}>
          {p.preferLocal ? t.settings.on : t.settings.off}
        </span>
        <span id="prefer-local-desc" className="w-full text-left text-base font-normal">
          {t.voice.preferLocalDesc}
        </span>
      </button>

      <label className="flex flex-col gap-1 text-lg font-semibold">
        {t.voice.speed}: {p.rate.toFixed(2)}×
        <input type="range" min={0.7} max={1.3} step={0.05} value={p.rate} onChange={(e) => p.onRate(Number(e.target.value))} className="h-10 accent-[rgb(var(--brand))]" />
      </label>

      <button type="button" onClick={p.onPreview} disabled={!p.current} className="min-h-[3.5rem] rounded-2xl bg-brand text-lg font-bold text-brand-ink disabled:opacity-50">
        {t.voice.preview}
      </button>

      <details className="rounded-xl bg-bg p-3 ring-1 ring-line">
        <summary className="min-h-[2.75rem] cursor-pointer text-lg font-semibold leading-[2.75rem]">{t.voice.advanced}</summary>
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls="voice-list"
          onClick={() => setShowAll((s) => !s)}
          className="mt-2 min-h-[3rem] w-full rounded-xl px-3 font-semibold ring-1 ring-line"
        >
          {showAll ? t.voice.hideVoices : t.voice.showVoices}
        </button>
        {showAll && (
          <div id="voice-list" className="mt-3 overflow-x-auto" data-testid="voice-list">
            {p.voices.length === 0 ? (
              <p>{t.voice.noVoices}</p>
            ) : (
              <table className="w-full border-collapse text-left text-base">
                <thead>
                  <tr>
                    <th className="p-1">{t.voice.colName}</th>
                    <th className="p-1">{t.voice.colLang}</th>
                    <th className="p-1">{t.voice.colLocal}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.voices.map((v) => (
                    <tr key={v.voiceURI + v.name} className={v === p.current ? "font-bold" : ""}>
                      <td className="break-words p-1">
                        {v.name}
                        {v === p.current ? " ✓" : ""}
                      </td>
                      <td className="p-1">{v.lang}</td>
                      <td className="p-1">{isRemote(v) ? t.voice.no : t.voice.yes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </details>
    </section>
  );
}
