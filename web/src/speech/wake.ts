import { keyOf, levenshtein, tokenize } from "../engine/normalize";

/**
 * Wake word "SunoSaathi" in either script, with the spellings recognisers
 * actually produce: "suno saathi", "sunosaathi", "suno sathi", "sono sathi",
 * "soon or saathi", "सुनो साथी", "सुनोसाथी", "सुनो सारथी", "hey suno saathi".
 *
 * Up to three consecutive words are joined into one phonetic key and compared
 * with the target. The first word must start like "suno" and the key must end
 * like "-thi", which keeps "Sunita" and "suno sabhi" out.
 */
const TARGET = keyOf("sunosaathi"); // "sunosati"
const MAX_DISTANCE = 2;

export interface WakeMatch {
  /** Text after the wake word, e.g. the command in "SunoSaathi, Rahul ko call karo". */
  rest: string;
}

export function matchWake(text: string): WakeMatch | null {
  const tokens = tokenize(text);
  for (let i = 0; i < tokens.length; i++) {
    if (!/^s[uo]/.test(tokens[i].key)) continue;
    let joined = "";
    for (let n = 1; n <= 3 && i + n <= tokens.length; n++) {
      joined += tokens[i + n - 1].key;
      if (joined.length < 6 || !/t[iy]$/.test(joined)) continue;
      if (levenshtein(joined, TARGET) <= MAX_DISTANCE) {
        const end = tokens[i + n - 1].end;
        return { rest: text.slice(end).replace(/^[\s,.!?।:;-]+/, "").trim() };
      }
    }
  }
  return null;
}

/** "bas", "band karo", "ruko", "stop", "रुको", "बस", "sunna band karo" — ends a session. */
const STOP_WORDS = new Set(["bas", "band", "ruko", "rukiye", "stop", "रुको", "रुकिए", "बस", "बंद", "chup", "enough"].map(keyOf));
const GLUE = new Set(["karo", "kar", "kardo", "करो", "कर", "ho", "jao", "jaao", "जाओ", "sunna", "सुनना", "listening", "it", "now", "abhi", "अभी", "please", "ab", "अब"].map(keyOf));

export function isStopPhrase(text: string): boolean {
  const tokens = tokenize(text).filter((t) => !t.filler);
  if (!tokens.length || tokens.length > 4) return false;
  return tokens.some((t) => STOP_WORDS.has(t.key)) && tokens.every((t) => STOP_WORDS.has(t.key) || GLUE.has(t.key));
}
