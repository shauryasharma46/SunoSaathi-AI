/**
 * Devanagari -> simple Roman transliteration, tuned for matching, not display.
 * Implements inherent-vowel handling plus the standard Hindi schwa-deletion
 * heuristics (word-final, and medial in a VC_CV context), so that
 * "बोलकर" -> "bolkar", "राहुल" -> "raahul", "कितना" -> "kitnaa".
 */

const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n",
  च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m",
  य: "y", र: "r", ल: "l", ळ: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h",
};

/** Consonant + nukta (NFC keeps these decomposed). */
const NUKTA_FORMS: Record<string, string> = { क: "q", ख: "kh", ग: "g", ज: "z", ड: "r", ढ: "rh", फ: "f", य: "y" };

const VOWELS: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri",
  ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o", ऍ: "e",
};

const MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};

const TAILS: Record<string, string> = { "ं": "n", "ँ": "n", "ः": "h" };
const VIRAMA = "्";
const NUKTA = "़";

interface Unit {
  /** Source consonant character, needed to apply a following nukta. */
  src: string;
  c: string;
  v: string;
  inherent: boolean;
  tail: string;
}

function render(units: Unit[]): string {
  const n = units.length;
  const last = units[n - 1];
  if (n > 1 && last.inherent && last.c) {
    last.v = "";
    last.inherent = false;
  }
  for (let i = 1; i < n - 1; i++) {
    const u = units[i];
    const prev = units[i - 1];
    const next = units[i + 1];
    if (u.inherent && u.c && !u.tail && prev.v !== "" && next.c && next.v !== "") {
      u.v = "";
      u.inherent = false;
    }
  }
  return units.map((u) => u.c + u.v + u.tail).join("");
}

export function hasDevanagari(s: string): boolean {
  return /[ऀ-ॿ]/.test(s);
}

export function transliterate(input: string): string {
  let out = "";
  let units: Unit[] = [];
  const flush = () => {
    if (units.length) out += render(units);
    units = [];
  };

  for (const ch of Array.from(input.normalize("NFC"))) {
    const last = units[units.length - 1];
    if (ch in CONSONANTS) {
      units.push({ src: ch, c: CONSONANTS[ch], v: "a", inherent: true, tail: "" });
    } else if (ch === NUKTA) {
      if (last && NUKTA_FORMS[last.src]) last.c = NUKTA_FORMS[last.src];
    } else if (ch in MATRAS) {
      if (last && last.c) {
        last.v = MATRAS[ch];
        last.inherent = false;
      } else {
        units.push({ src: "", c: "", v: MATRAS[ch], inherent: false, tail: "" });
      }
    } else if (ch === VIRAMA) {
      if (last) {
        last.v = "";
        last.inherent = false;
      }
    } else if (ch in VOWELS) {
      units.push({ src: "", c: "", v: VOWELS[ch], inherent: false, tail: "" });
    } else if (ch in TAILS) {
      if (last) last.tail += TAILS[ch];
    } else {
      flush();
      out += ch;
    }
  }
  flush();
  return out;
}
