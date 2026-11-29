import { keyOf, levenshtein } from "../engine/normalize";

/**
 * Keyword matching for the curated media lists, across Hindi (Devanagari),
 * English and Hinglish spellings. "hanuman chalisa", "हनुमान चालीसा" and
 * "hanuman chaleesa" all reduce to the same keys.
 */

/** Extra folding on top of the engine's keyOf, for spellings it leaves apart. */
export function mediaKey(word: string): string {
  return keyOf(word)
    .replace(/ea/g, "e") // gayatri / gaytri, shivaya / shivay
    .replace(/n(?=[bp])/g, "m") // अंबे / ambe
    .replace(/nh$/, "ng") // सिंह / singh
    .replace(/ah$/, "h") // namah / नमः
    .replace(/(?<=.{3})a$/, ""); // mantra / मंत्र (final schwa)
}

/** Words that never identify a video or artist: apps, play verbs, "song", grammar. */
const FILLER = [
  "youtube", "yutub", "utube", "यूट्यूब", "spotify", "स्पॉटिफाई", "स्पोटिफाई",
  "par", "pe", "pr", "on", "in", "mein", "me", "पर", "पे", "में",
  "chalao", "chala", "chalaiye", "chalana", "bajao", "baja", "sunao", "suna", "sunna", "lagao", "laga", "lagana", "play", "start", "kholo", "open",
  "चलाओ", "चला", "चलाइए", "चलाना", "बजाओ", "बजा", "सुनाओ", "सुना", "सुनना", "लगाओ", "लगा", "खोलो",
  "song", "songs", "gana", "gaana", "gane", "gaane", "geet", "video", "audio", "full", "original",
  "गाना", "गाने", "गीत", "वीडियो",
  "ka", "ki", "ke", "ko", "the", "a", "of", "by", "please", "plz", "mujhe", "mere", "liye", "do", "de", "dijiye", "karo", "kar",
  "का", "की", "के", "को", "मुझे", "मेरे", "लिए", "दो", "दीजिए", "करो", "कर",
];
// Never add a word whose key equals a real title word ("bajana" folds to "bhajan").
const FILLER_KEYS = new Set(FILLER.map(mediaKey));

/** Meaningful keys of a phrase, filler removed. */
export function mediaTokens(text: string): string[] {
  return (text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map(mediaKey).filter((k) => k && !FILLER_KEYS.has(k));
}

const close = (a: string, b: string) => a === b || (a.length >= 6 && b.length >= 6 && levenshtein(a, b) <= 1);

export interface Matchable {
  /** Phrases that identify this item; every word of one phrase must be present. */
  keys: string[];
}

/**
 * The item whose key phrase is fully present in the query, preferring the
 * longest phrase. Returns null when nothing matches, so callers fall back to search.
 */
export function bestMatch<T extends Matchable>(query: string | null | undefined, items: readonly T[]): T | null {
  if (!query) return null;
  const words = mediaTokens(query);
  if (!words.length) return null;
  let best: T | null = null;
  let bestLen = 0;
  for (const item of items) {
    for (const phrase of item.keys) {
      const need = mediaTokens(phrase);
      if (!need.length) continue;
      if (need.every((k) => words.some((w) => close(w, k))) && need.length > bestLen) {
        best = item;
        bestLen = need.length;
      }
    }
  }
  return best;
}
