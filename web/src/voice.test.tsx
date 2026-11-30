import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import App from "./App";
import { opener } from "./actions/opener";
import { STALL_START_TIMEOUT_MS } from "./speech/speechQueue";

/* Voice fixes: female voice chosen deterministically, per-language choice, local voices preferred,
   stalled online voices fall back, and a debug list of what the browser reports. */

class FakeUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  lang = "";
  rate = 1;
  pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}
const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

const MAC = [
  v("Albert", "en-US"),
  v("Lekha", "hi-IN"),
  v("Rishi", "en-IN"),
  v("Samantha", "en-US"),
  v("Veena", "en-IN"),
  v("Google US English", "en-US", false),
  v("Google हिन्दी", "hi-IN", false),
];

function installSynth(initial: SpeechSynthesisVoice[]) {
  let list = initial;
  const listeners = new Set<() => void>();
  const synth = {
    speak: vi.fn(),
    cancel: vi.fn(),
    speaking: false,
    pending: false,
    getVoices: () => list,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return {
    synth,
    spoken: () => synth.speak.mock.calls.map((c) => c[0] as FakeUtterance),
    load: (l: SpeechSynthesisVoice[]) =>
      act(async () => {
        list = l;
        listeners.forEach((f) => f());
      }),
  };
}

const setLang = (lang: string) => localStorage.setItem("sunosaathi:lang", JSON.stringify(lang));
const openSettings = () => fireEvent.click(screen.getByRole("button", { name: /^(Settings|सेटिंग)$/ }));
const panel = () => within(screen.getByTestId("voice-settings"));
const testVoice = () => fireEvent.click(panel().getByRole("button", { name: /^(Test voice|Awaaz test karein|आवाज़ टेस्ट करें)$/ }));

beforeEach(() => {
  localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true }));
  vi.spyOn(opener, "open").mockImplementation(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
});

describe("which voice speaks (Mac-like list)", () => {
  it.each([
    ["en", "Veena"],
    ["hi", "Lekha"],
    ["hinglish", "Lekha"],
  ])("%s -> %s", async (lang, name) => {
    setLang(lang);
    const s = installSynth(MAC);
    render(<App />);
    openSettings();
    testVoice();
    expect(s.spoken().at(-1)!.voice?.name).toBe(name);
  });

  it("English without Veena uses Samantha (female), not Rishi (male)", () => {
    setLang("en");
    const s = installSynth(MAC.filter((x) => x.name !== "Veena"));
    render(<App />);
    openSettings();
    testVoice();
    expect(s.spoken().at(-1)!.voice?.name).toBe("Samantha");
  });

  it("voices that load late (voiceschanged) are used; nothing is picked from the empty list", async () => {
    setLang("en");
    const s = installSynth([]);
    render(<App />);
    openSettings();
    expect(panel().getByRole("button", { name: "Test voice" })).toBeDisabled(); // no voice picked from an empty list
    await s.load(MAC);
    testVoice();
    expect(s.spoken().at(-1)!.voice?.name).toBe("Veena");
  });
});

describe("Voice section in Settings", () => {
  it("lists only voices for the current language, labelled on device / online", () => {
    setLang("en");
    installSynth(MAC);
    render(<App />);
    openSettings();
    const opts = panel().getAllByRole("option").map((o) => o.textContent);
    expect(opts[0]).toBe("Automatic (best available) — Veena");
    expect(opts).toContain("Veena (en-IN, on device)");
    expect(opts).toContain("Google US English (en-US, online)");
    expect(opts.some((o) => o?.includes("Lekha"))).toBe(false);
  });

  it("the choice is saved per language and used for speech", () => {
    setLang("en");
    const s = installSynth(MAC);
    render(<App />);
    openSettings();
    fireEvent.change(panel().getByLabelText("Voice"), { target: { value: "Rishi" } });
    testVoice();
    expect(s.spoken().at(-1)!.voice?.name).toBe("Rishi");
    expect(JSON.parse(localStorage.getItem("sunosaathi:voicePrefs")!)).toEqual({ en: "Rishi" });
  });

  it("'Prefer local voices' is on by default and remembered", () => {
    installSynth(MAC);
    render(<App />);
    openSettings();
    const sw = panel().getByRole("switch", { name: "Device ki awaaz pehle chunein" });
    expect(sw).toHaveAttribute("aria-checked", "true");
    fireEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(JSON.parse(localStorage.getItem("sunosaathi:preferLocal")!)).toBe(false);
  });

  it("Advanced → Show available voices lists name, lang and localService for every voice", () => {
    setLang("en");
    installSynth(MAC);
    render(<App />);
    openSettings();
    fireEvent.click(panel().getByRole("button", { name: "Show available voices" }));
    const rows = within(screen.getByTestId("voice-list")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(MAC.length);
    expect(rows.map((r) => r.textContent)).toContain("Google हिन्दीhi-INNo");
    expect(rows.map((r) => r.textContent)).toContain("Veena ✓en-INYes");
  });

  it.each([
    ["hi", "आवाज़ टेस्ट करें", "डिवाइस की आवाज़ पहले चुनें", "उपलब्ध आवाज़ें दिखाएँ"],
    ["en", "Test voice", "Prefer local voices", "Show available voices"],
    ["hinglish", "Awaaz test karein", "Device ki awaaz pehle chunein", "Uplabdh awaazein dikhayein"],
  ])("labels in %s", (lang, test, local, show) => {
    setLang(lang);
    installSynth(MAC);
    render(<App />);
    openSettings();
    expect(panel().getByRole("button", { name: test })).toBeInTheDocument();
    expect(panel().getByRole("switch", { name: local })).toBeInTheDocument();
    expect(panel().getByRole("button", { name: show })).toBeInTheDocument();
  });
});

describe("only a male voice", () => {
  it("one-time hint, honest wording, dismissed for good", () => {
    setLang("en");
    installSynth([v("Rishi", "en-IN")]);
    const { unmount } = render(<App />);
    const hint = screen.getByTestId("male-voice-hint");
    expect(hint).toHaveTextContent("Only a male voice was found on this device. You can choose another voice in Settings.");
    fireEvent.click(within(hint).getByRole("button", { name: "OK" }));
    expect(screen.queryByTestId("male-voice-hint")).not.toBeInTheDocument();
    unmount();
    render(<App />);
    expect(screen.queryByTestId("male-voice-hint")).not.toBeInTheDocument();
  });

  it("Hinglish wording", () => {
    installSynth([v("Microsoft Hemant - Hindi (India)", "hi-IN"), v("Rishi", "en-IN")]);
    render(<App />);
    expect(screen.getByTestId("male-voice-hint")).toHaveTextContent("Is device par sirf purush awaaz mili. Settings mein dusri awaaz chun sakte hain.");
  });

  it("no hint when a female voice exists", () => {
    setLang("en");
    installSynth(MAC);
    render(<App />);
    expect(screen.queryByTestId("male-voice-hint")).not.toBeInTheDocument();
  });
});

describe("a stalled online voice", () => {
  it("retries with the local voice; if nothing works, says the reply is on screen only", () => {
    vi.useFakeTimers();
    setLang("en");
    // Only online voices for English, so there is no local voice to retry with.
    const s = installSynth([v("Google US English", "en-US", false)]);
    render(<App />);
    openSettings();
    testVoice();
    act(() => void vi.advanceTimersByTime(1000)); // mic not open: speech starts at once
    expect(s.spoken().at(-1)!.voice?.name).toBe("Google US English");
    act(() => void vi.advanceTimersByTime(STALL_START_TIMEOUT_MS));
    expect(screen.getByTestId("voice-notice")).toHaveTextContent("The voice stalled, so the reply is shown on screen only.");
  });

  it("with a local voice available, the retry uses it", () => {
    vi.useFakeTimers();
    setLang("hi");
    const s = installSynth([v("Google हिन्दी", "hi-IN", false), v("Microsoft Hemant - Hindi (India)", "hi-IN")]);
    render(<App />);
    openSettings();
    testVoice();
    expect(s.spoken().at(-1)!.voice?.name).toBe("Google हिन्दी"); // female online beats male local
    act(() => void vi.advanceTimersByTime(STALL_START_TIMEOUT_MS));
    expect(s.spoken().at(-1)!.voice?.name).toBe("Microsoft Hemant - Hindi (India)");
    expect(screen.queryByTestId("voice-notice")).not.toBeInTheDocument();
  });
});
