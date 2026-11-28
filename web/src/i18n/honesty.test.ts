import { describe, it, expect } from "vitest";
import { STRINGS, LANGUAGES } from ".";

/** Words that would claim an outcome a browser cannot know. */
const FORBIDDEN = [/\bsent\b/i, /bhej diya/i, /bhej di/i, /भेज दिया/, /भेज दी/, /\bdelivered\b/i, /WCAG/i, /certified/i];

function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    const fn = value as (...a: unknown[]) => unknown;
    let out: unknown;
    try {
      out = fn("Rahul", "msg");
    } catch {
      out = fn(new Date(2026, 10, 28, 7), new Date(2026, 10, 27, 15)); // date formatters
    }
    return typeof out === "string" ? [out] : [];
  }
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

describe("honesty strings", () => {
  it.each(LANGUAGES)("%s never claims a message was sent or certification", (lang) => {
    for (const s of allStrings(STRINGS[lang])) {
      for (const bad of FORBIDDEN) expect(s, `"${s}"`).not.toMatch(bad);
    }
  });

  it("Hinglish call wording is exactly as specified", () => {
    expect(STRINGS.hinglish.replies.callStarted("Rahul")).toContain("call shuru kar raha hoon");
  });

  it("all three languages define the same keys", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v).map((s) => `${k}.${s}`) : [k])).sort();
    expect(keys(STRINGS.hi)).toEqual(keys(STRINGS.en));
    expect(keys(STRINGS.hinglish)).toEqual(keys(STRINGS.en));
  });
});
