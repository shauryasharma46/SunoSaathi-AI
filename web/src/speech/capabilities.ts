import type { Lang } from "../i18n/types";
import { isHindiVoice as isHindi, pickVoice, rankVoices as rankVoicesPure } from "./voices";

export interface SpeechCapabilities {
  recognition: boolean;
  synthesis: boolean;
  /** A voice exists that can speak replies for this UI language. */
  voiceForLang: boolean;
  voiceName: string | null;
  /** A Hindi (hi-*) voice is installed. Needed to speak Devanagari. */
  hindiVoice: boolean;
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

/** Automatic order of candidate voices (see `voices.ts` for the rule). */
export function rankVoices(voices: SpeechSynthesisVoice[], lang: Lang, preferLocal = true): SpeechSynthesisVoice[] {
  return rankVoicesPure(voices, lang, preferLocal);
}

/** The user's chosen voice for this language if still available, else the best automatic one. */
export function bestVoice(voices: SpeechSynthesisVoice[], lang: Lang, preferredURI?: string | null, preferLocal = true): SpeechSynthesisVoice | null {
  return pickVoice(voices, lang, { voiceURI: preferredURI, preferLocal });
}

/** Hindi and Hinglish replies are spoken in Devanagari when the voice is Hindi. */
export function speaksDevanagari(voice: SpeechSynthesisVoice | null): boolean {
  return !!voice && isHindi(voice);
}

/** Voices offered in Settings for the current language, best first. */
export function selectableVoices(voices: SpeechSynthesisVoice[], lang: Lang, preferLocal = true): SpeechSynthesisVoice[] {
  return rankVoicesPure(voices, lang, preferLocal);
}

export function getVoices(win: Window = window): SpeechSynthesisVoice[] {
  try {
    return win.speechSynthesis?.getVoices() ?? [];
  } catch {
    return [];
  }
}

export function probeCapabilities(
  lang: Lang,
  voices: SpeechSynthesisVoice[],
  win: Window = window,
  preferredURI?: string | null,
  preferLocal = true,
): SpeechCapabilities {
  const recognition = hasRecognition(win);
  const synthesis = typeof win.speechSynthesis !== "undefined";
  const voice = synthesis ? bestVoice(voices, lang, preferredURI, preferLocal) : null;
  return {
    recognition,
    synthesis,
    voiceForLang: voice !== null,
    voiceName: voice?.name ?? null,
    hindiVoice: voices.some(isHindi),
    limited: !recognition || voice === null,
  };
}
