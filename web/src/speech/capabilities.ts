import type { Lang } from "../i18n/types";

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

const norm = (s: string) => s.replace("_", "-").toLowerCase();
const isHindi = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith("hi");
const isEnIN = (v: SpeechSynthesisVoice) => norm(v.lang) === "en-in";
const isEnglish = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith("en");

/** Voice names are the only gender signal browsers expose; this list covers common Chrome/macOS/Windows voices. */
const FEMALE = /female|google\s*(हिन्दी|hindi)|lekha|kalpana|swara|heera|neerja|veena|isha|aditi|raveena|priya|sangeeta|samantha|karen|moira|tessa|zira/i;
const MALE = /\bmale\b|rishi|hemant|madhur|ravi|prabhat|aarav|daniel|alex|fred|david|mark/i;
const isFemale = (v: SpeechSynthesisVoice) => FEMALE.test(v.name);
const isMale = (v: SpeechSynthesisVoice) => !isFemale(v) && MALE.test(v.name);

/**
 * Best-first voice order.
 * Hindi and Hinglish: "Google हिन्दी", "Lekha", any hi-IN female, other Hindi
 * voices, then en-IN female, then other en-IN voices.
 * English: en-IN female, other en-IN, then other English voices (female first).
 */
export function rankVoices(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice[] {
  const tiers: ((v: SpeechSynthesisVoice) => boolean)[] =
    lang === "en"
      ? [
          (v) => isEnIN(v) && isFemale(v),
          (v) => isEnIN(v) && !isMale(v),
          (v) => isEnIN(v),
          (v) => isEnglish(v) && isFemale(v),
          (v) => isEnglish(v),
        ]
      : [
          (v) => /google\s*(हिन्दी|hindi)/i.test(v.name),
          (v) => /lekha/i.test(v.name),
          (v) => isHindi(v) && isFemale(v),
          (v) => isHindi(v) && !isMale(v),
          (v) => isHindi(v),
          (v) => isEnIN(v) && isFemale(v),
          (v) => isEnIN(v),
        ];
  const out: SpeechSynthesisVoice[] = [];
  for (const tier of tiers) for (const v of voices) if (tier(v) && !out.includes(v)) out.push(v);
  return out;
}

/** The user's chosen voice if it is still installed, else the best automatic one. */
export function bestVoice(voices: SpeechSynthesisVoice[], lang: Lang, preferredURI?: string | null): SpeechSynthesisVoice | null {
  const chosen = preferredURI ? voices.find((v) => v.voiceURI === preferredURI) : undefined;
  if (chosen) return chosen;
  const ranked = rankVoices(voices, lang);
  // Hindi text needs a Hindi voice; an English voice cannot read Devanagari.
  if (lang === "hi") return ranked.find(isHindi) ?? null;
  return ranked[0] ?? null;
}

/** Hindi and Hinglish replies are spoken in Devanagari when the voice is Hindi. */
export function speaksDevanagari(voice: SpeechSynthesisVoice | null): boolean {
  return !!voice && isHindi(voice);
}

/** Voices worth offering in the settings list. */
export function selectableVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return voices.filter((v) => isHindi(v) || isEnglish(v));
}

export function getVoices(win: Window = window): SpeechSynthesisVoice[] {
  try {
    return win.speechSynthesis?.getVoices() ?? [];
  } catch {
    return [];
  }
}

export function probeCapabilities(lang: Lang, voices: SpeechSynthesisVoice[], win: Window = window, preferredURI?: string | null): SpeechCapabilities {
  const recognition = hasRecognition(win);
  const synthesis = typeof win.speechSynthesis !== "undefined";
  const voice = synthesis ? bestVoice(voices, lang, preferredURI) : null;
  return {
    recognition,
    synthesis,
    voiceForLang: voice !== null,
    voiceName: voice?.name ?? null,
    hindiVoice: voices.some(isHindi),
    limited: !recognition || voice === null,
  };
}
