import { useCallback, useEffect, useMemo, useState } from "react";
import { HTML_LANG, LangContext, STRINGS, isLang, type Lang } from "./i18n";
import { readJSON, writeJSON } from "./state/storage";
import { useCapabilities } from "./speech/useCapabilities";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { CapabilityStatus } from "./components/CapabilityStatus";
import { QuickActions } from "./components/QuickActions";

const LANG_KEY = "lang";

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => readJSON<Lang>(LANG_KEY, "hinglish", isLang));
  const t = STRINGS[lang];
  const caps = useCapabilities(lang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeJSON(LANG_KEY, next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  const ctx = useMemo(() => ({ lang, t, setLang }), [lang, t, setLang]);

  return (
    <LangContext.Provider value={ctx}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-3 focus:text-brand-ink">
        Skip to main content
      </a>
      <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 px-4 pb-10 pt-6">
        <header className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" className="h-12 w-12" />
            <div>
              <h1 className="text-3xl font-bold tracking-tight">SunoSaathi</h1>
              <p className="text-lg text-muted">{t.tagline}</p>
            </div>
          </div>
          <LanguageSwitcher />
        </header>

        <main id="main" className="flex flex-col gap-6">
          <CapabilityStatus caps={caps} />

          <section className="flex flex-col items-center gap-3 py-2" aria-label={t.micLabel}>
            <button
              type="button"
              disabled
              aria-describedby="mic-note"
              className="flex h-40 w-40 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg ring-8 ring-brand/15 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
              <span className="sr-only">{t.micLabel}</span>
            </button>
            <p id="mic-note" className="text-base text-muted">
              {t.micComing}
            </p>
          </section>

          <form className="flex flex-col gap-2" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="command" className="text-lg font-semibold">
              {t.typeHere}
            </label>
            <div className="flex gap-2">
              <input
                id="command"
                type="text"
                disabled
                maxLength={300}
                placeholder={t.typePlaceholder}
                aria-describedby="quick-actions-note"
                className="min-h-[3.5rem] flex-1 rounded-2xl bg-surface px-4 text-lg ring-1 ring-line placeholder:text-muted disabled:cursor-not-allowed"
              />
              <button type="submit" disabled className="min-h-[3.5rem] rounded-2xl bg-brand px-5 text-lg font-semibold text-brand-ink disabled:opacity-60">
                {t.send}
              </button>
            </div>
          </form>

          <QuickActions />
        </main>

        <footer className="mt-auto border-t border-line pt-4 text-sm text-muted">{t.footerHonesty}</footer>
      </div>
    </LangContext.Provider>
  );
}
