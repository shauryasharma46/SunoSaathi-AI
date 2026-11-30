import { describe, it, expect } from "vitest";
import { bestVoice, probeCapabilities, rankVoices, speaksDevanagari } from "./capabilities";

const voice = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

const fakeWindow = (opts: { recognition: boolean; synthesis: boolean }) =>
  ({
    ...(opts.recognition ? { webkitSpeechRecognition: function () {} } : {}),
    ...(opts.synthesis ? { speechSynthesis: { getVoices: () => [] } } : {}),
  }) as unknown as Window;

const ALL = [
  voice("Rishi", "en-IN"),
  voice("Microsoft Heera - English (India)", "en-IN"),
  voice("Microsoft Hemant - Hindi (India)", "hi-IN"),
  voice("Microsoft Kalpana - Hindi (India)", "hi-IN"),
  voice("Lekha", "hi-IN"),
  voice("Google हिन्दी", "hi-IN", false),
  voice("Samantha", "en-US"),
];
const names = (vs: SpeechSynthesisVoice[]) => vs.map((v) => v.name);

describe("voice picker order (Hindi / Hinglish)", () => {
  it("Hindi: female local (Lekha > Kalpana) > female remote > male last; no English voices", () => {
    expect(names(rankVoices(ALL, "hi"))).toEqual(["Lekha", "Microsoft Kalpana - Hindi (India)", "Google हिन्दी", "Microsoft Hemant - Hindi (India)"]);
  });

  it("Hinglish: female local Hindi, then female local English, then female remote, male last", () => {
    expect(names(rankVoices(ALL, "hinglish"))).toEqual([
      "Lekha",
      "Microsoft Kalpana - Hindi (India)",
      "Microsoft Heera - English (India)",
      "Samantha",
      "Google हिन्दी",
      "Microsoft Hemant - Hindi (India)",
      "Rishi",
    ]);
  });

  it.each([
    [["Lekha", "Microsoft Kalpana - Hindi (India)"], "Lekha"],
    [["Microsoft Hemant - Hindi (India)", "Microsoft Kalpana - Hindi (India)"], "Microsoft Kalpana - Hindi (India)"],
    [["Rishi", "Microsoft Heera - English (India)"], "Microsoft Heera - English (India)"],
  ])("from %j picks %s for Hinglish", (available, expected) => {
    const vs = ALL.filter((v) => available.includes(v.name));
    expect(bestVoice(vs, "hinglish")?.name).toBe(expected);
  });

  it("Hindi never falls back to an English voice (it cannot read Devanagari)", () => {
    expect(bestVoice([voice("Rishi", "en-IN")], "hi")).toBeNull();
  });

  it("Hinglish falls back to en-IN and then speaks the Roman text", () => {
    const v = bestVoice([voice("Rishi", "en-IN")], "hinglish");
    expect(v?.name).toBe("Rishi");
    expect(speaksDevanagari(v)).toBe(false);
    expect(speaksDevanagari(bestVoice(ALL, "hinglish"))).toBe(true);
  });

  it("English prefers an en-IN female voice", () => {
    expect(bestVoice(ALL, "en")?.name).toBe("Microsoft Heera - English (India)");
  });

  it("a voice chosen in settings wins while it is installed", () => {
    expect(bestVoice(ALL, "hi", "Lekha")?.name).toBe("Lekha");
    expect(bestVoice(ALL, "hi", "Gone voice")?.name).toBe("Lekha");
  });

  it("handles underscore locales (Android style)", () => {
    expect(bestVoice([voice("Hindi", "hi_IN")], "hi")?.name).toBe("Hindi");
  });
});

describe("probeCapabilities", () => {
  it("is Limited without recognition", () => {
    const caps = probeCapabilities("hi", [voice("Lekha", "hi-IN")], fakeWindow({ recognition: false, synthesis: true }));
    expect(caps.limited).toBe(true);
  });

  it("is Limited for Hindi without a Hindi voice, and reports it", () => {
    const caps = probeCapabilities("hi", [voice("Samantha", "en-US")], fakeWindow({ recognition: true, synthesis: true }));
    expect(caps.voiceForLang).toBe(false);
    expect(caps.hindiVoice).toBe(false);
    expect(caps.limited).toBe(true);
  });

  it("is ready with recognition and a Hindi voice", () => {
    const caps = probeCapabilities("hinglish", ALL, fakeWindow({ recognition: true, synthesis: true }));
    expect(caps.limited).toBe(false);
    expect(caps.voiceName).toBe("Lekha");
  });
});
