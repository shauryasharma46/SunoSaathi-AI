import { LANGUAGES, STRINGS, useLang } from "../i18n";

/** Small radio group: screen readers announce "1 of 3, selected". Each option is named in its own language. */
export function LanguageSwitcher() {
  const { lang, t, setLang } = useLang();
  return (
    <fieldset>
      <legend className="sr-only">{t.chooseLanguage}</legend>
      <div className="flex w-fit rounded-full bg-surface p-1 ring-1 ring-line" role="radiogroup" aria-label={t.chooseLanguage}>
        {LANGUAGES.map((code) => {
          const selected = code === lang;
          return (
            <label
              key={code}
              className={`flex min-h-[2.75rem] cursor-pointer items-center justify-center rounded-full px-3 text-sm font-bold focus-within:outline focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-brand ${
                selected ? "bg-brand text-brand-ink" : "text-ink"
              }`}
            >
              <input type="radio" name="language" value={code} checked={selected} onChange={() => setLang(code)} className="sr-only" />
              <span lang={code === "hi" ? "hi" : code === "en" ? "en" : "hi-Latn"}>{STRINGS[code].languageName}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
