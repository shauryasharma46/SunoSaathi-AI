import type { Lang } from "../i18n/types";

/**
 * Voice selection: one pure, deterministic function, so the same voice list
 * always gives the same voice (tests cover Mac, Windows, Android, remote-only
 * and empty lists).
 *
 * Rule, best first:
 *   (a) the voice the user chose in Settings for this language, if it is still available;
 *   (b) a female LOCAL voice for the language, using a preference list per language
 *       (en-IN: Veena, Heera, Neerja, Kalpana; hi-IN: Lekha, Kalpana, Swara), then any
 *       other voice whose name marks it female (e.g. contains "Female");
 *   (c) any other local voice for the language (gender unknown);
 *   (d) remote voices (Chrome's "Google …" voices, localService false), which can stall;
 *   (e) none: the app shows text only.
 * A male voice (e.g. Rishi, Hemant) is used only as a last resort: never when a female
 * voice exists, local or remote. So a female remote voice beats a male local one.
 *
 * Gender is INFERRED FROM VOICE NAMES: the Web Speech API does not expose gender. A voice
 * whose name we do not recognise counts as "unknown", which ranks between female and male.
 *
 * Languages: English uses en-IN first, then other English accents. Hindi uses Hindi voices
 * only (Devanagari text needs a Hindi voice). Hinglish prefers a Hindi voice (it then speaks
 * the Devanagari version of the reply), then en-IN, then other English voices.
 * With "Prefer local voices" off, local and remote voices of the same gender are not
 * separated; female-before-male still applies.
 */

export interface VoicePreference {
  /** voiceURI chosen in Settings for this language, or null for automatic. */
  voiceURI?: string | null;
  /** Prefer local (on-device) voices over remote ones. Default true. */
  preferLocal?: boolean;
}

type Gender = "female" | "unknown" | "male";

const norm = (s: string) => s.replace("_", "-").toLowerCase();
export const isHindiVoice = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith("hi");
const isEnIN = (v: SpeechSynthesisVoice) => norm(v.lang) === "en-in";
const isEnglish = (v: SpeechSynthesisVoice) => norm(v.lang).startsWith("en");
/** Remote voices report localService false. Missing (undefined) is treated as local. */
export const isRemote = (v: SpeechSynthesisVoice) => v.localService === false;

/** Female name preferences per language, best first. */
const PREFERRED: Record<"en-IN" | "hi-IN", string[]> = {
  "en-IN": ["veena", "heera", "neerja", "kalpana"],
  "hi-IN": ["lekha", "kalpana", "swara"],
};

const FEMALE =
  /female|veena|heera|neerja|kalpana|lekha|swara|google\s*(हिन्दी|hindi)|aditi|raveena|priya|isha|sangeeta|samantha|karen|moira|tessa|victoria|kathy|shelley|sandy|flo\b|grandma|allison|ava\b|susan|zoe|fiona|serena|martha|catherine|zira|hazel|susan|libby|sonia|natasha|aria|jenny|google uk english female/i;
const MALE =
  /\bmale\b|rishi|hemant|madhur|ravi\b|prabhat|aarav|daniel|alex\b|fred|albert|ralph|junior|eddy|reed|rocko|grandpa|tom\b|aaron|arthur|oliver|gordon|thomas|david|mark\b|george|ryan|guy\b/i;
/** Novelty voices on macOS: never chosen automatically. */
const NOVELTY = /bad news|good news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox/i;

export function genderOf(v: SpeechSynthesisVoice): Gender {
  if (FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/gi, ""))) return "female";
  if (MALE.test(v.name)) return "male";
  return "unknown";
}

/** Language groups for a UI language, best first. A voice outside every group is not a candidate. */
function languageGroups(lang: Lang): ((v: SpeechSynthesisVoice) => boolean)[] {
  if (lang === "hi") return [isHindiVoice];
  if (lang === "en") return [isEnIN, (v) => isEnglish(v) && !isEnIN(v)];
  return [isHindiVoice, isEnIN, (v) => isEnglish(v) && !isEnIN(v)];
}

/** Voices that can speak this language, in no particular order. */
export function voicesForLang(voices: readonly SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice[] {
  const groups = languageGroups(lang);
  return voices.filter((v) => groups.some((g) => g(v)));
}

function preferenceIndex(v: SpeechSynthesisVoice): number {
  const list = isHindiVoice(v) ? PREFERRED["hi-IN"] : isEnIN(v) ? PREFERRED["en-IN"] : [];
  const i = list.findIndex((n) => v.name.toLowerCase().includes(n));
  return i < 0 ? list.length : i;
}

const GENDER_RANK: Record<Gender, number> = { female: 0, unknown: 1, male: 2 };

/** Every candidate for the language, best first (automatic order, ignoring the user's choice). */
export function rankVoices(voices: readonly SpeechSynthesisVoice[], lang: Lang, preferLocal = true): SpeechSynthesisVoice[] {
  const groups = languageGroups(lang);
  const group = (v: SpeechSynthesisVoice) => groups.findIndex((g) => g(v));
  const keyed = voices
    .map((v, order) => ({ v, order, g: group(v) }))
    .filter((x) => x.g >= 0)
    .map((x) => ({
      ...x,
      novelty: NOVELTY.test(x.v.name) ? 1 : 0,
      gender: GENDER_RANK[genderOf(x.v)],
      remote: preferLocal && isRemote(x.v) ? 1 : 0,
      pref: preferenceIndex(x.v),
    }));
  keyed.sort(
    (a, b) =>
      a.novelty - b.novelty || a.gender - b.gender || a.remote - b.remote || a.g - b.g || a.pref - b.pref || a.order - b.order,
  );
  return keyed.map((x) => x.v);
}

/** The voice to speak with, or null (text only). See the rule at the top of this file. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: Lang, pref: VoicePreference = {}): SpeechSynthesisVoice | null {
  const ranked = rankVoices(voices, lang, pref.preferLocal ?? true);
  if (pref.voiceURI) {
    const chosen = ranked.find((v) => v.voiceURI === pref.voiceURI);
    if (chosen) return chosen;
  }
  return ranked[0] ?? null;
}

/** Next best LOCAL voice after `current`, used when a remote voice stalls. */
export function fallbackVoice(voices: readonly SpeechSynthesisVoice[], lang: Lang, current: SpeechSynthesisVoice | null): SpeechSynthesisVoice | null {
  return rankVoices(voices, lang, true).find((v) => v !== current && v.voiceURI !== current?.voiceURI && !isRemote(v)) ?? null;
}

/** True when voices exist for the language but every one of them sounds male (by name). */
export function onlyMaleVoices(voices: readonly SpeechSynthesisVoice[], lang: Lang): boolean {
  const list = voicesForLang(voices, lang).filter((v) => !NOVELTY.test(v.name));
  return list.length > 0 && list.every((v) => genderOf(v) === "male");
}

/* --------------------------------------------------------- loading voices */

export interface VoiceSource {
  getVoices(): SpeechSynthesisVoice[];
  addEventListener?(type: "voiceschanged", fn: () => void): void;
  removeEventListener?(type: "voiceschanged", fn: () => void): void;
}

/** How long to wait for Chrome to load voices before treating the list as final (empty). */
export const VOICES_TIMEOUT_MS = 1500;

/**
 * Chrome fills getVoices() asynchronously. Resolve with the list as soon as it is
 * non-empty (now or on voiceschanged), or with whatever exists after the timeout.
 */
export function waitForVoices(source: VoiceSource | undefined, timeoutMs = VOICES_TIMEOUT_MS): Promise<SpeechSynthesisVoice[]> {
  const read = () => {
    try {
      return source?.getVoices() ?? [];
    } catch {
      return [];
    }
  };
  const now = read();
  if (now.length || !source) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      source.removeEventListener?.("voiceschanged", onChange);
      resolve(read());
    };
    const onChange = () => {
      if (read().length) done();
    };
    const timer = setTimeout(done, timeoutMs);
    source.addEventListener?.("voiceschanged", onChange);
  });
}
