/**
 * Exactly three languages are in scope. Adding a language means adding a
 * code here, a strings file, and a speech-locale entry; nothing else changes.
 */
export const LANGUAGES = ["hi", "en", "hinglish"] as const;
export type Lang = (typeof LANGUAGES)[number];

/** Recognition / synthesis locale per UI language. Hinglish has no locale of its own. */
export const SPEECH_LOCALE: Record<Lang, "hi-IN" | "en-IN"> = {
  hi: "hi-IN",
  en: "en-IN",
  hinglish: "hi-IN",
};

/** <html lang> value per UI language. Hinglish is Hindi written in Roman script. */
export const HTML_LANG: Record<Lang, string> = {
  hi: "hi",
  en: "en-IN",
  hinglish: "hi-Latn",
};

export interface Strings {
  languageName: string;
  tagline: string;
  chooseLanguage: string;
  statusReady: string;
  statusLimited: string;
  limitedReasonNoRecognition: string;
  limitedReasonNoVoice: string;
  fullVoice: string;
  micLabel: string;
  micComing: string;
  typeHere: string;
  typePlaceholder: string;
  send: string;
  quickActions: string;
  comingNext: string;
  actions: {
    call: string;
    whatsapp: string;
    reminder: string;
    time: string;
    youtube: string;
    search: string;
  };
  footerHonesty: string;
}
