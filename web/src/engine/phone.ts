import { keyOf, tokenize } from "./normalize";

/**
 * Indian mobile numbers from typed or spoken input:
 * "9876543210", "+91 98765 43210", "098765-43210", "९८७६५४३२१०",
 * and digit words ("nau aath saat ...", "nine eight seven ...").
 */
const DIGIT_WORDS: [string[], number][] = [
  [["zero", "shunya", "sunya", "sifar", "shoonya", "शून्य", "ज़ीरो", "जीरो"], 0],
  [["ek", "one", "एक"], 1],
  [["do", "two", "दो"], 2],
  [["teen", "three", "तीन"], 3],
  [["char", "chaar", "four", "चार"], 4],
  [["paanch", "panch", "five", "पाँच", "पांच"], 5],
  [["chhe", "chhah", "che", "six", "छह", "छः", "छे"], 6],
  [["saat", "seven", "सात"], 7],
  [["aath", "eight", "आठ"], 8],
  [["nau", "nine", "नौ"], 9],
];
const DIGIT_BY_KEY = new Map<string, number>();
for (const [words, d] of DIGIT_WORDS) for (const w of words) DIGIT_BY_KEY.set(keyOf(w), d);

/** Accepts 10 digits starting 6-9, optionally prefixed by 91 or 0. Returns +91XXXXXXXXXX. */
export function normalizeIndianMobile(digits: string): string | null {
  let d = digits.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

interface PhoneToken {
  rom: string;
  key: string;
}

/** Find the first run of digit tokens / digit words that forms a valid mobile number. */
export function findPhone(tokens: PhoneToken[]): { phone: string; used: Set<number> } | null {
  let run = "";
  let used = new Set<number>();
  const check = () => {
    const phone = normalizeIndianMobile(run);
    return phone ? { phone, used } : null;
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const piece = /^\d+$/.test(t.rom) ? t.rom : DIGIT_BY_KEY.has(t.key) ? String(DIGIT_BY_KEY.get(t.key)) : null;
    if (piece !== null) {
      run += piece;
      used.add(i);
      continue;
    }
    const found = check();
    if (found) return found;
    run = "";
    used = new Set();
  }
  return check();
}

export function parsePhoneText(text: string): string | null {
  return findPhone(tokenize(text))?.phone ?? null;
}

/** "+919876543210" -> "+91 98765 43210" */
export function formatPhone(phone: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

/**
 * Any phone number from an address book, as E.164. India (+91) is the default
 * country: "+91 98765 43210", "098765 43210", "98765-43210", "0751 234 5678"
 * all become +91…; "+44 20 7946 0958" and "0044…" keep their own country code.
 * Short codes, toll-free and junk return null.
 */
export function normalizePhoneE164(raw: string): string | null {
  const text = toAsciiDigitsOnly(raw).trim();
  if (!/\d/.test(text)) return null;
  const main = text.replace(/\s*(?:ext\.?|x|#)\s*\d+$/i, ""); // drop extensions
  const plus = /^\s*\+/.test(main);
  let d = main.replace(/\D/g, "");
  if (plus || d.startsWith("00")) {
    if (!plus) d = d.slice(2);
    if (d.startsWith("91")) return indian(d.slice(2), true);
    return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  }
  if (d.length === 12 && d.startsWith("91")) return indian(d.slice(2), true);
  if (d.length === 11 && d.startsWith("0")) return indian(d.slice(1), true);
  return indian(d, false);
}

/** Ten Indian digits: any landline/mobile when a 0 or +91 prefix said so, otherwise mobiles (6-9) only. */
function indian(d: string, prefixed: boolean): string | null {
  if (d.length !== 10) return null;
  return (prefixed ? /^[1-9]\d{9}$/ : /^[6-9]\d{9}$/).test(d) ? `+91${d}` : null;
}

function toAsciiDigitsOnly(s: string): string {
  return s.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x0966));
}
