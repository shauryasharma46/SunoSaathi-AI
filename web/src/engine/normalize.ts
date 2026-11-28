import { hasDevanagari, transliterate } from "./transliterate";

export interface Token {
  /** Original text, original casing and script. Used for extracting messages and queries. */
  raw: string;
  /** Lowercase Roman form. */
  rom: string;
  /** Phonetic key used for matching. */
  key: string;
  start: number;
  end: number;
  filler: boolean;
}

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/** Replace Devanagari digits 1:1 so string offsets stay valid. */
export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

/**
 * Collapse spelling variation so "Rahool"/"rahul"/"राहुल", "WhatsApp"/"watsapp",
 * "dawa"/"दवा" land on the same key.
 */
export function squash(s: string): string {
  let x = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  x = x.replace(/w/g, "v").replace(/q/g, "k").replace(/z/g, "j").replace(/x/g, "ks");
  x = x.replace(/ph/g, "f");
  // "kh" stays distinct so "khol" (open) never collides with "कॉल"/"kol" (call).
  x = x.replace(/kh/g, "x");
  x = x.replace(/([kgcjtdpbsv])h/g, "$1");
  x = x.replace(/ee/g, "i").replace(/oo/g, "u").replace(/ou/g, "u");
  // Collapse repeated letters only: digits must survive ("112" stays "112").
  x = x.replace(/([a-z])\1+/g, "$1");
  x = x.replace(/a[iye]/g, "e").replace(/au/g, "o");
  x = x.replace(/([a-z])\1+/g, "$1");
  return x;
}

/**
 * Speech recognisers often split brand names into two words ("whats app",
 * "you tube", "व्हाट्स ऐप", "यू ट्यूब"). Join them before tokenizing.
 */
const SPLIT_WORDS: [RegExp, string][] = [
  [/\bwhats?\s+app\b/gi, "WhatsApp"],
  [/\byou\s+tube\b/gi, "YouTube"],
  [/\binsta\s+gram\b/gi, "Instagram"],
  [/\bg\s+mail\b/gi, "Gmail"],
  [/\bface\s+book\b/gi, "Facebook"],
  [/व्हाट्स\s+(ऐप|एप|अप|एप्प)/g, "व्हाट्सऐप"],
  [/वॉट्स\s+(ऐप|एप|अप)/g, "वॉट्सऐप"],
  [/यू\s+ट्यूब/g, "यूट्यूब"],
  [/इंस्टा\s+ग्राम/g, "इंस्टाग्राम"],
];

export function joinSplitWords(text: string): string {
  return SPLIT_WORDS.reduce((s, [re, joined]) => s.replace(re, joined), text);
}

export function romanize(word: string): string {
  const base = hasDevanagari(word) ? transliterate(word) : word;
  return base.toLowerCase().replace(/['’]/g, "");
}

export function keyOf(word: string): string {
  return squash(romanize(toAsciiDigits(word)));
}

/** Words that carry no meaning for intent: politeness and hesitation. */
const FILLER_WORDS = [
  "arre", "are", "arey", "zara", "jara", "na", "ji", "please", "plz", "pls", "kripya", "kripaya",
  "yaar", "bhai", "bhaiya", "toh", "umm", "um", "hmm", "uh", "acha", "achha", "accha",
  "अरे", "ज़रा", "जरा", "ना", "जी", "कृपया", "यार", "भाई", "तो", "अच्छा",
];
const FILLER_KEYS = new Set(FILLER_WORDS.map(keyOf));

const TOKEN_RE = /[\p{L}\p{M}\p{N}]+(?:[:.'’][\p{L}\p{M}\p{N}]+)*/gu;

export function tokenize(text: string): Token[] {
  const ascii = toAsciiDigits(text);
  const tokens: Token[] = [];
  for (const m of ascii.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const raw = text.slice(start, end);
    const rom = romanize(m[0]);
    const key = squash(rom);
    if (!key) continue;
    tokens.push({ raw, rom, key, start, end, filler: FILLER_KEYS.has(key) });
  }
  return tokens;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}
