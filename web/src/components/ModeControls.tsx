import { useLang } from "../i18n";
import { MODE_KEYS, clampTextSize, type ModeKey, type Profile } from "../state/profile";

interface Props {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
  /** Show "1." … "4." key hints (first-run screen uses number keys). */
  numbered?: boolean;
}

/**
 * The four combinable modes, text size and contrast. Each mode is a large
 * switch with an honest description of what it does and its limits.
 */
export function ModeControls({ profile, onChange, numbered }: Props) {
  const { t } = useLang();
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {MODE_KEYS.map((key: ModeKey, i) => {
          const on = profile[key];
          return (
            <li key={key}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-describedby={`mode-desc-${key}`}
                onClick={() => onChange({ [key]: !on })}
                className={`flex min-h-[5.5rem] w-full items-start gap-3 rounded-2xl p-4 text-left ring-2 ${on ? "bg-brand text-brand-ink ring-brand" : "bg-surface ring-line"}`}
              >
                <span aria-hidden="true" className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-lg font-bold ring-2 ${on ? "bg-brand-ink text-brand ring-brand-ink" : "ring-line"}`}>
                  {on ? "✓" : numbered ? i + 1 : ""}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-xl font-bold">
                    {t.modes[key].name}
                  </span>
                  <span id={`mode-desc-${key}`} className="text-base">
                    {t.modes[key].desc}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4 ring-1 ring-line">
        <p className="text-lg font-semibold" id="text-size-label">
          {t.modes.textSize}: <span data-testid="text-size">{profile.textSize}%</span>
        </p>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby="text-size-label">
          <button
            type="button"
            onClick={() => onChange({ textSize: clampTextSize(profile.textSize - 25) })}
            disabled={profile.textSize <= 100}
            aria-label={t.modes.smaller}
            className="min-h-[3.5rem] min-w-[3.5rem] rounded-xl bg-bg text-lg font-bold ring-2 ring-line disabled:opacity-40"
          >
            A−
          </button>
          <input
            type="range"
            min={100}
            max={200}
            step={25}
            value={profile.textSize}
            onChange={(e) => onChange({ textSize: clampTextSize(Number(e.target.value)) })}
            aria-label={t.modes.textSize}
            aria-valuetext={`${profile.textSize}%`}
            className="h-10 min-w-0 flex-[1_1_6rem] accent-[rgb(var(--brand))]"
          />
          <button
            type="button"
            onClick={() => onChange({ textSize: clampTextSize(profile.textSize + 25) })}
            disabled={profile.textSize >= 200}
            aria-label={t.modes.larger}
            className="min-h-[3.5rem] min-w-[3.5rem] rounded-xl bg-bg text-2xl font-bold ring-2 ring-line disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={profile.highContrast}
        onClick={() => onChange({ highContrast: !profile.highContrast })}
        className={`flex min-h-[3.75rem] w-full items-center justify-between gap-3 rounded-2xl px-4 text-lg font-semibold ring-2 ${profile.highContrast ? "bg-black text-[#ffdd00] ring-[#ffdd00]" : "bg-surface ring-line"}`}
      >
        {t.modes.contrast}
        <span className="rounded-full px-3 py-1 text-base ring-1 ring-current">{profile.highContrast ? t.settings.on : t.settings.off}</span>
      </button>
    </div>
  );
}
