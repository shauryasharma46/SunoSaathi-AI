import { createContext, useContext } from "react";
import { en } from "./en";
import { hi } from "./hi";
import { hinglish } from "./hinglish";
import { LANGUAGES, type Lang, type Strings } from "./types";

export * from "./types";

export const STRINGS: Record<Lang, Strings> = { hi, en, hinglish };

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

export interface LangContextValue {
  lang: Lang;
  t: Strings;
  setLang: (lang: Lang) => void;
}

export const LangContext = createContext<LangContextValue | null>(null);

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside <LangContext.Provider>");
  return ctx;
}
