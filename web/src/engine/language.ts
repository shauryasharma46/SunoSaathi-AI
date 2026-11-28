import type { Lang } from "../i18n/types";
import { keyOf, type Token } from "./normalize";
import { hasDevanagari } from "./transliterate";

/** Roman-script words that only appear in Hindi, i.e. the text is Hinglish, not English. */
const HINGLISH_MARKERS = new Set(
  [
    "ko", "ka", "ki", "ke", "hai", "hain", "karo", "kholo", "par", "pe", "mein", "mujhe", "mere", "mera",
    "kal", "aaj", "parso", "baje", "bhejo", "lagao", "chalao", "abhi", "kya", "kitna", "kitne", "din",
    "yaad", "dilana", "nahi", "nahin", "haan", "jawab", "hua", "gaya", "hoon", "subah", "shaam", "raat",
    "bete", "beta", "dawa", "bolkar", "kaun", "karna", "dikhao", "batao", "sunao",
  ].map(keyOf),
);

/** Detect the language of the input. Used for the result field; replies follow the UI language. */
export function detectLanguage(tokens: Token[], uiLang: Lang): Lang {
  if (!tokens.length) return uiLang;
  const deva = tokens.filter((t) => hasDevanagari(t.raw)).length;
  if (deva / tokens.length >= 0.5) return "hi";
  const markers = tokens.filter((t) => !hasDevanagari(t.raw) && HINGLISH_MARKERS.has(t.key)).length;
  if (markers > 0 || deva > 0) return "hinglish";
  return "en";
}
