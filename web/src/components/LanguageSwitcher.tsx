import { LANGUAGES, STRINGS, useLang } from "../i18n";

/** Radio group so screen readers announce "1 of 3, selected". Each option is named in its own language. */
export function LanguageSwitcher() {
  const { lang, t, setLang } = useLang();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{t.chooseLanguage}</legend>
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface p-1.5 ring-1 ring-line" role="radiogroup" aria-label={t.chooseLanguage}>
        {LANGUAGES.map((code) => {
          const selected = code === lang;
          return (
            <label
              key={code}
              className={`relative flex min-h-[3.25rem] cursor-pointer items-center justify-center rounded-xl px-2 text-base font-semibold transition-colors focus-within:outline focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-brand ${
                selected ? "bg-brand text-brand-ink shadow-sm" : "text-ink hover:bg-bg"
              }`}
            >
              <input
                type="radio"
                name="language"
                value={code}
                checked={selected}
                onChange={() => setLang(code)}
                className="sr-only"
                lang={code === "en" ? "en" : "hi"}
              />
              <span lang={code === "hi" ? "hi" : code === "en" ? "en" : "hi-Latn"}>{STRINGS[code].languageName}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
