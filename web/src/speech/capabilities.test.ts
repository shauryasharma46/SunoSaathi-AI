import { describe, it, expect } from "vitest";
import { pickVoice, probeCapabilities } from "./capabilities";

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

const fakeWindow = (opts: { recognition: boolean; synthesis: boolean }) =>
  ({
    ...(opts.recognition ? { webkitSpeechRecognition: function () {} } : {}),
    ...(opts.synthesis ? { speechSynthesis: { getVoices: () => [] } } : {}),
  }) as unknown as Window;

describe("pickVoice", () => {
  it("prefers an exact locale match", () => {
    const v = pickVoice([voice("Rishi", "en-IN"), voice("Lekha", "hi-IN")], "hi-IN");
    expect(v?.name).toBe("Lekha");
  });

  it("falls back to the same base language", () => {
    expect(pickVoice([voice("Samantha", "en-US")], "en-IN")?.name).toBe("Samantha");
  });

  it("handles underscore locales (Android style)", () => {
    expect(pickVoice([voice("Hindi", "hi_IN")], "hi-IN")?.name).toBe("Hindi");
  });

  it("returns null when no voice matches", () => {
    expect(pickVoice([voice("Samantha", "en-US")], "hi-IN")).toBeNull();
  });
});

describe("probeCapabilities", () => {
  it("is Limited without recognition", () => {
    const caps = probeCapabilities("hi", [voice("Lekha", "hi-IN")], fakeWindow({ recognition: false, synthesis: true }));
    expect(caps.limited).toBe(true);
    expect(caps.recognition).toBe(false);
  });

  it("is Limited without a voice for the language", () => {
    const caps = probeCapabilities("hi", [voice("Samantha", "en-US")], fakeWindow({ recognition: true, synthesis: true }));
    expect(caps.voiceForLang).toBe(false);
    expect(caps.limited).toBe(true);
  });

  it("Hinglish prefers the Indian-English voice", () => {
    const caps = probeCapabilities("hinglish", [voice("Lekha", "hi-IN"), voice("Rishi", "en-IN")], fakeWindow({ recognition: true, synthesis: true }));
    expect(caps.voiceName).toBe("Rishi");
  });

  it("Hinglish falls back to a Hindi voice", () => {
    const caps = probeCapabilities("hinglish", [voice("Lekha", "hi-IN")], fakeWindow({ recognition: true, synthesis: true }));
    expect(caps.limited).toBe(false);
    expect(caps.voiceName).toBe("Lekha");
  });
});
