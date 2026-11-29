import { LANGUAGES, STRINGS, useLang } from "../i18n";

/** Small radio group: screen readers announce "1 of 3, selected". Each option is named in its own language. */
export function LanguageSwitcher({ big = false }: { big?: boolean }) {
  const { lang, t, setLang } = useLang();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t.chooseLanguage}</legend>
      <div className={`flex max-w-full flex-wrap rounded-3xl bg-surface p-1 ring-1 ring-line ${big ? "w-full" : "w-fit"}`} role="radiogroup" aria-label={t.chooseLanguage}>
        {LANGUAGES.map((code) => {
          const selected = code === lang;
          return (
            <label
              key={code}
              className={`flex cursor-pointer items-center justify-center rounded-full font-bold ${big ? "min-h-[4rem] flex-1 px-4 text-xl" : "min-h-[2.75rem] px-3 text-sm"} focus-within:outline focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-brand ${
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
