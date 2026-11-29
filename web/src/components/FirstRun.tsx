import { useEffect, useRef, type KeyboardEvent } from "react";
import { LANGUAGES, STRINGS, useLang, type Lang } from "../i18n";
import { MODE_KEYS, type Profile } from "../state/profile";
import { ModeControls } from "./ModeControls";
import { Icon } from "./Icon";

interface Props {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
  onLang: (lang: Lang) => void;
  onReadAloud: () => void;
  onDone: () => void;
}

/**
 * First-run setup: big language buttons, then the mode picker. Works by touch,
 * keyboard (1–4 toggle modes, Enter starts) and can be read aloud.
 */
export function FirstRun({ profile, onChange, onLang, onReadAloud, onDone }: Props) {
  const { lang, t } = useLang();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "INPUT") return;
    const n = Number(e.key);
    if (n >= 1 && n <= MODE_KEYS.length) {
      e.preventDefault();
      const key = MODE_KEYS[n - 1];
      onChange({ [key]: !profile[key] });
    } else if (e.key === "Enter" && target.tagName !== "BUTTON") {
      e.preventDefault();
      onDone();
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="first-run-title" className="fixed inset-0 z-[55] overflow-y-auto bg-bg" onKeyDown={onKeyDown} data-testid="first-run">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-12 w-12" />
          <h1 id="first-run-title" ref={heading} tabIndex={-1} className="min-w-0 break-words text-2xl font-bold leading-tight outline-none sm:text-3xl">
            {t.modes.title}
          </h1>
        </div>
        <p className="text-lg">{t.modes.intro}</p>
        <button type="button" onClick={onReadAloud} className="flex min-h-[3.5rem] items-center justify-center gap-2 self-start rounded-2xl bg-surface px-5 text-lg font-semibold ring-2 ring-brand">
          <Icon name="speaker" className="h-6 w-6" />
          {t.modes.readAloud}
        </button>

        <section aria-labelledby="step-lang" className="flex flex-col gap-3">
          <h2 id="step-lang" className="text-2xl font-bold">
            {t.modes.step1}
          </h2>
          <div role="radiogroup" aria-labelledby="step-lang" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-3">
            {LANGUAGES.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={lang === code}
                onClick={() => onLang(code)}
                lang={code === "hi" ? "hi" : code === "en" ? "en" : "hi-Latn"}
                className={`min-h-[5rem] break-words rounded-2xl px-2 text-2xl font-bold ring-2 ${lang === code ? "bg-brand text-brand-ink ring-brand" : "bg-surface ring-line"}`}
              >
                {STRINGS[code].languageName}
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="step-modes" className="flex flex-col gap-3">
          <h2 id="step-modes" className="text-2xl font-bold">
            {t.modes.step2}
          </h2>
          <ModeControls profile={profile} onChange={onChange} numbered />
        </section>

        <button type="button" onClick={onDone} className="min-h-[5rem] rounded-3xl bg-brand text-2xl font-bold text-brand-ink shadow-lg">
          {t.modes.start}
        </button>
        <p className="text-sm text-muted">{t.footerHonesty}</p>
      </div>
    </div>
  );
}

/** Everything on the first-run screen as one spoken text, for "Sunkar samjhiye". */
export function firstRunSpeech(s: (typeof STRINGS)[Lang]): string {
  return [s.modes.title, s.modes.intro, ...MODE_KEYS.map((k, i) => `${i + 1}. ${s.modes[k].name}. ${s.modes[k].desc}`), s.modes.start].join(" ");
}
