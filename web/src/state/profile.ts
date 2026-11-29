import { readJSON, writeJSON } from "./storage";

/** The person's chosen way of using SunoSaathi. Modes combine freely. */
export interface Profile {
  setupDone: boolean;
  handsFree: boolean;
  screenReader: boolean;
  captions: boolean;
  simple: boolean;
  /** Percent of the browser's base font size, 100–200. */
  textSize: number;
  highContrast: boolean;
  /** Earphone mode: shorter spoken replies and a longer gap before the mic reopens. Off by default. */
  earphone: boolean;
}

export type ModeKey = "handsFree" | "screenReader" | "captions" | "simple";
export const MODE_KEYS: ModeKey[] = ["handsFree", "screenReader", "captions", "simple"];

export const DEFAULT_PROFILE: Profile = {
  setupDone: false,
  handsFree: false,
  screenReader: false,
  captions: false,
  simple: false,
  textSize: 100,
  highContrast: false,
  earphone: false,
};

export const TEXT_SIZES = [100, 125, 150, 175, 200] as const;
export const clampTextSize = (n: number) => Math.min(200, Math.max(100, Math.round(n / 25) * 25));

const KEY = "profile";

/** Merge stored values over defaults, keeping only well-typed fields. */
export function loadProfile(): Profile {
  const raw = readJSON<Record<string, unknown>>(KEY, {}, (v): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v));
  const p: Profile = { ...DEFAULT_PROFILE };
  for (const k of ["setupDone", "handsFree", "screenReader", "captions", "simple", "highContrast", "earphone"] as const) {
    if (typeof raw[k] === "boolean") p[k] = raw[k] as boolean;
  }
  if (typeof raw.textSize === "number") p.textSize = clampTextSize(raw.textSize);
  return p;
}

export function saveProfile(p: Profile): boolean {
  return writeJSON(KEY, p);
}
