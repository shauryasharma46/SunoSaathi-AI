import { describe, it, expect } from "vitest";
import { STRINGS, LANGUAGES } from ".";

/** Words that would claim an outcome a browser cannot know or a certification we do not have. */
const FORBIDDEN = [
  /\bsent\b/i, /bhej diya/i, /bhej di\b/i, /भेज दिया/, /भेज दी/, /\bdelivered\b/i,
  /call ho gaya/i, /call lag gaya/i, /कॉल हो गया/, /call placed/i, /calling now/i,
  /brightness (kam|badha) (kar )?di/i, /phone ki brightness kam/i, /device brightness (is|was) (changed|reduced)/i,
  /WCAG/i, /certified/i,
];

function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") {
    const fn = value as (...a: unknown[]) => unknown;
    let out: unknown;
    try {
      out = fn("Rahul", "msg");
    } catch {
      out = fn(new Date(2026, 10, 28, 7), new Date(2026, 10, 27, 15));
    }
    return typeof out === "string" ? [out] : [];
  }
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

describe("honesty strings", () => {
  it.each(LANGUAGES)("%s never claims a call was placed, a message was sent, device control, or certification", (lang) => {
    for (const s of allStrings(STRINGS[lang])) {
      for (const bad of FORBIDDEN) expect(s, `"${s}"`).not.toMatch(bad);
    }
  });

  it("required Hinglish wording", () => {
    const r = STRINGS.hinglish.result;
    expect(r.whatsappSend).toBe("WhatsApp khul gaya hai, wahan Send dabayein.");
    expect(r.whatsappStatus).toBe("WhatsApp khul gaya hai. Neeche Status tab dabayiye.");
    expect(r.dim).toBe("App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye.");
    expect(r.dialler("Rahul")).toMatch(/^Dialler khul gaya/);
  });

  it("contacts screen never claims phone contact access, in every language", () => {
    expect(STRINGS.hinglish.contacts.privacy).toMatch(/contacts nahi padh sakta/);
    expect(STRINGS.en.contacts.privacy).toMatch(/cannot read your phone's contacts/);
    expect(STRINGS.hi.contacts.privacy).toMatch(/संपर्क नहीं पढ़ सकता/);
  });

  it("all three languages define the same keys", () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v).map((s) => `${k}.${s}`) : [k])).sort();
    expect(keys(STRINGS.hi)).toEqual(keys(STRINGS.en));
    expect(keys(STRINGS.hinglish)).toEqual(keys(STRINGS.en));
  });
});
