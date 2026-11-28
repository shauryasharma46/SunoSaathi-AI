import { VOICE_LOCALE, type Lang } from "../i18n/types";

export interface SpeechCapabilities {
  recognition: boolean;
  synthesis: boolean;
  /** A synthesis voice exists for this UI language. */
  voiceForLang: boolean;
  /** Name of the voice we would use, for transparency in the UI. */
  voiceName: string | null;
  limited: boolean;
}

type WindowWithSpeech = Window & {
  SpeechRecognition?: unknown;
  webkitSpeechRecognition?: unknown;
};

export function hasRecognition(win: Window = window): boolean {
  const w = win as WindowWithSpeech;
  return typeof w.SpeechRecognition === "function" || typeof w.webkitSpeechRecognition === "function";
}

/** Pick the best voice for a locale: exact match first, then same language, preferring local voices. */
export function pickVoice(voices: SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice | null {
  const norm = (s: string) => s.replace("_", "-").toLowerCase();
  const target = norm(locale);
  const base = target.split("-")[0];
  const exact = voices.filter((v) => norm(v.lang) === target);
  const sameLang = voices.filter((v) => norm(v.lang).split("-")[0] === base);
  const pool = exact.length ? exact : sameLang;
  if (!pool.length) return null;
  return pool.find((v) => v.localService) ?? pool[0];
}

/** Voice for a UI language. Hinglish prefers en-IN (reads Roman Hindi well), then any Hindi voice. */
export function voiceFor(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  return pickVoice(voices, VOICE_LOCALE[lang]) ?? (lang === "hinglish" ? pickVoice(voices, "hi-IN") : null);
}

export function getVoices(win: Window = window): SpeechSynthesisVoice[] {
  try {
    return win.speechSynthesis?.getVoices() ?? [];
  } catch {
    return [];
  }
}

export function probeCapabilities(lang: Lang, voices: SpeechSynthesisVoice[], win: Window = window): SpeechCapabilities {
  const recognition = hasRecognition(win);
  const synthesis = typeof win.speechSynthesis !== "undefined";
  const voice = synthesis ? voiceFor(voices, lang) : null;
  return {
    recognition,
    synthesis,
    voiceForLang: voice !== null,
    voiceName: voice?.name ?? null,
    limited: !recognition || voice === null,
  };
}
