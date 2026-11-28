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

export type ModeName = "captions" | "voice";

export interface Strings {
  languageName: string;
  tagline: string;
  chooseLanguage: string;
  skipToMain: string;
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

  conversation: {
    title: string;
    you: string;
    saathi: string;
    empty: string;
  };

  labels: {
    working: string;
    opensApp: string;
    demoOnly: string;
  };

  confirm: {
    callTitle: (name: string) => string;
    callBody: string;
    demoNumber: string;
    yes: string;
    no: string;
    keysHint: string;
  };

  replies: {
    /** Only after the tel: link has been triggered. */
    callStarted: (name: string) => string;
    cancelled: string;
    whoToCall: string;
    didYouMean: (name: string) => string;
    notFound: (heard: string) => string;
    giveUpContact: string;
    nothingToConfirm: string;
    timeNow: (d: Date) => string;
    dateToday: (d: Date) => string;
    unknown: string;
    examples: [string, string, string];
    understood: (summary: string) => string;
    nextStep: string;
    summary: {
      whatsappMessage: (name: string | null, message: string | null) => string;
      openWhatsapp: string;
      youtube: (query: string | null) => string;
      google: (query: string | null) => string;
      reminder: (when: string | null, what: string | null) => string;
      mode: (mode: ModeName) => string;
    };
    when: (d: Date, now: Date) => string;
  };
}
