import { keyOf } from "./normalize";

/**
 * Hinglish / Hindi / English time parsing for reminders.
 * Handles: aaj/kal/parso, subah/dopahar/shaam/raat, am/pm, "7 baje", "7:30",
 * "saat baje", "saade saat", "sava", "paune", "dedh", "dhai", Devanagari digits
 * (already ASCII after tokenizing), and "10 minute baad" / "in 2 hours".
 */

interface TimeToken {
  key: string;
  rom: string;
}

export interface ParsedTime {
  date: Date;
  /** Token indexes consumed, so callers can exclude them from the reminder text. */
  used: Set<number>;
}

const k = (words: string[]) => new Set(words.map(keyOf));

const DAY_OFFSETS: [Set<string>, number][] = [
  [k(["aaj", "आज", "today", "tonight"]), 0],
  [k(["kal", "कल", "tomorrow"]), 1],
  [k(["parso", "parson", "parsoon", "परसों", "परसो"]), 2],
];

type Part = "morning" | "afternoon" | "evening" | "night" | "am" | "pm";
const PARTS: [Set<string>, Part][] = [
  [k(["subah", "subeh", "savere", "sawere", "सुबह", "सवेरे", "morning"]), "morning"],
  [k(["dopahar", "dopehar", "dophar", "दोपहर", "afternoon", "noon"]), "afternoon"],
  [k(["shaam", "sham", "शाम", "evening"]), "evening"],
  [k(["raat", "rat", "रात", "night", "tonight"]), "night"],
  [k(["am", "a.m"]), "am"],
  [k(["pm", "p.m"]), "pm"],
];

const NUMBER_WORDS: [string[], number][] = [
  [["ek", "एक", "one"], 1], [["do", "दो", "two"], 2], [["teen", "तीन", "three"], 3],
  [["char", "chaar", "चार", "four"], 4], [["paanch", "panch", "पाँच", "पांच", "five"], 5],
  [["chhah", "chhe", "chah", "che", "छह", "छः", "six"], 6], [["saat", "सात", "seven"], 7],
  [["aath", "आठ", "eight"], 8], [["nau", "नौ", "nine"], 9], [["das", "दस", "ten"], 10],
  [["gyarah", "gyara", "ग्यारह", "eleven"], 11], [["barah", "bara", "बारह", "twelve"], 12],
];
const NUMBER_BY_KEY = new Map<string, number>();
for (const [words, n] of NUMBER_WORDS) for (const w of words) NUMBER_BY_KEY.set(keyOf(w), n);

const HOUR_MARKERS = k(["baje", "बजे", "bajkar", "oclock", "o'clock", "baj"]);
const AT = k(["at", "around"]);
const HALF_PAST = k(["saade", "sadhe", "saadhe", "साढ़े", "साढे"]);
const QUARTER_PAST = k(["sava", "savaa", "sawa", "सवा"]);
const QUARTER_TO = k(["paune", "pone", "पौने"]);
const DEDH = k(["dedh", "derh", "डेढ़", "डेढ"]);
const DHAI = k(["dhai", "dhaai", "ढाई"]);
const MINUTE_UNITS = k(["minute", "minutes", "min", "mins", "minat", "मिनट"]);
const HOUR_UNITS = k(["ghanta", "ghante", "ghante", "घंटा", "घंटे", "hour", "hours", "hr", "hrs"]);
const LATER = k(["baad", "बाद", "later"]);
const IN = k(["in"]);

const CLOCK_RE = /^(\d{1,2})(?:[:.](\d{2}))?(am|pm)?$/;

function findDayOffset(tokens: TimeToken[], used: Set<number>): number | null {
  for (let i = 0; i < tokens.length; i++) {
    for (const [set, off] of DAY_OFFSETS) {
      if (set.has(tokens[i].key)) {
        used.add(i);
        return off;
      }
    }
  }
  return null;
}

function findPart(tokens: TimeToken[], used: Set<number>): Part | null {
  let part: Part | null = null;
  for (let i = 0; i < tokens.length; i++) {
    for (const [set, p] of PARTS) {
      if (set.has(tokens[i].key)) {
        used.add(i);
        // am/pm is more specific than subah/shaam, keep it if both appear.
        if (!part || p === "am" || p === "pm") part = p;
      }
    }
  }
  return part;
}

function findRelative(tokens: TimeToken[], used: Set<number>): number | null {
  for (let i = 0; i < tokens.length - 1; i++) {
    const n = Number(tokens[i].rom) || NUMBER_BY_KEY.get(tokens[i].key);
    if (!n) continue;
    const unit = tokens[i + 1].key;
    const isMin = MINUTE_UNITS.has(unit);
    const isHour = HOUR_UNITS.has(unit);
    if (!isMin && !isHour) continue;
    const after = tokens[i + 2]?.key;
    const before = tokens[i - 1]?.key;
    if ((after && LATER.has(after)) || (before && IN.has(before))) {
      used.add(i).add(i + 1);
      if (after && LATER.has(after)) used.add(i + 2);
      if (before && IN.has(before)) used.add(i - 1);
      return n * (isMin ? 60_000 : 3_600_000);
    }
  }
  return null;
}

function findClock(tokens: TimeToken[], used: Set<number>): { h: number; m: number; part: Part | null } | null {
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1]?.key;
    const prev = tokens[i - 1]?.key;
    const anchored = (next !== undefined && (HOUR_MARKERS.has(next) || next === "am" || next === "pm")) || (prev !== undefined && AT.has(prev));

    let h: number | null = null;
    let m = 0;
    let part: Part | null = null;

    const clock = CLOCK_RE.exec(t.rom);
    if (clock) {
      h = Number(clock[1]);
      m = clock[2] ? Number(clock[2]) : 0;
      if (clock[3]) part = clock[3] as Part;
    } else if (DEDH.has(t.key) && anchored) {
      h = 1;
      m = 30;
    } else if (DHAI.has(t.key) && anchored) {
      h = 2;
      m = 30;
    } else if (NUMBER_BY_KEY.has(t.key) && (anchored || (prev && (HALF_PAST.has(prev) || QUARTER_PAST.has(prev) || QUARTER_TO.has(prev))))) {
      h = NUMBER_BY_KEY.get(t.key)!;
    }
    if (h === null || h > 23 || m > 59) continue;
    // A bare digit far from any time word is probably not a time ("2 log").
    if (clock && !clock[2] && !clock[3] && !anchored && !(prev && (HALF_PAST.has(prev) || QUARTER_PAST.has(prev) || QUARTER_TO.has(prev)))) continue;

    used.add(i);
    if (next && HOUR_MARKERS.has(next)) used.add(i + 1);
    if (prev && AT.has(prev)) used.add(i - 1);
    if (prev && HALF_PAST.has(prev)) { m = 30; used.add(i - 1); }
    if (prev && QUARTER_PAST.has(prev)) { m = 15; used.add(i - 1); }
    if (prev && QUARTER_TO.has(prev)) { h = h - 1 || 12; m = 45; used.add(i - 1); }
    return { h, m, part };
  }
  return null;
}

function to24(h: number, part: Part | null, hasDay: boolean, now: Date, base: Date, m: number): number {
  switch (part) {
    case "morning":
    case "am":
      return h === 12 ? 0 : h;
    case "afternoon":
    case "evening":
    case "pm":
      return h < 12 ? h + 12 : h;
    case "night":
      return h < 5 || h === 12 ? h % 12 : h < 12 ? h + 12 : h;
    default: {
      if (h > 12) return h;
      if (hasDay) return h <= 6 ? h + 12 : h;
      // No day and no part of day: the next occurrence of h or h+12 from now.
      const am = new Date(base);
      am.setHours(h % 12, m, 0, 0);
      if (am > now) return h % 12;
      const pm = new Date(base);
      pm.setHours((h % 12) + 12, m, 0, 0);
      return pm > now ? (h % 12) + 12 : h % 12;
    }
  }
}

export function parseTime(tokens: TimeToken[], now: Date): ParsedTime | null {
  const used = new Set<number>();
  const rel = findRelative(tokens, used);
  if (rel !== null) return { date: new Date(now.getTime() + rel), used };

  const dayOffset = findDayOffset(tokens, used);
  const clock = findClock(tokens, used);
  const part = clock?.part ?? findPart(tokens, used);
  if (!clock) return null;

  const base = new Date(now);
  base.setDate(base.getDate() + (dayOffset ?? 0));
  const h24 = to24(clock.h, part, dayOffset !== null, now, base, clock.m);
  const date = new Date(base);
  date.setHours(h24, clock.m, 0, 0);
  // "subah 7 baje" said at 9 pm with no day means tomorrow morning.
  if (dayOffset === null && date <= now) date.setDate(date.getDate() + 1);
  return { date, used };
}
