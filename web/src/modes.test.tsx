import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import App from "./App";
import { opener } from "./actions/opener";
/// <reference types="node" />
import { readFileSync } from "node:fs";

// Vitest stubs CSS imports, so read the stylesheet itself to check the mode rules.
const css = readFileSync("src/styles.css", "utf8"); // vitest runs from web/

/* ----------------------------------------------------------------- helpers */

let openSpy: ReturnType<typeof vi.fn<(url: string) => boolean>>;
const setProfile = (p: Record<string, unknown>) => localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true, ...p }));
const storedProfile = () => JSON.parse(localStorage.getItem("sunosaathi:profile") ?? "{}");
const html = () => document.documentElement;
const box = () => screen.getByLabelText(/^(Yahan likhiye|यहाँ लिखें|Type here)$/);
const type = (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.submit(box().closest("form")!);
};
const bar = () => within(screen.getByRole("navigation"));
const announcer = () => screen.getByTestId("announcer");

class FakeUtterance {
  text: string;
  voice: unknown = null;
  lang = "";
  rate = 1;
  pitch = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}
function installSynth() {
  const voices = [{ name: "Lekha", lang: "hi-IN", localService: true, default: false, voiceURI: "Lekha" }];
  const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => voices, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return synth;
}
const spoken = (synth: ReturnType<typeof installSynth>) => synth.speak.mock.calls.map((c) => c[0] as FakeUtterance);

class FakeRecognition {
  static all: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  started = false;
  aborted = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onend?.();
  }
}
const mic = () => FakeRecognition.all.filter((r) => r.started && !r.aborted).at(-1)!;
const installRecognition = () => {
  FakeRecognition.all = [];
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
};

beforeEach(() => {
  openSpy = vi.fn<(url: string) => boolean>(() => true);
  vi.spyOn(opener, "open").mockImplementation(openSpy);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
  for (const c of ["mode-handsfree", "mode-simple", "mode-screenreader", "mode-captions"]) html().classList.remove(c);
  html().removeAttribute("data-contrast");
  html().style.fontSize = "";
});

/* --------------------------------------------------------------- first run */

describe("first-run setup", () => {
  it("appears on first visit, with big language buttons and four honest mode cards", () => {
    render(<App />);
    const setup = within(screen.getByTestId("first-run"));
    expect(setup.getByRole("heading", { level: 1 })).toHaveTextContent("SunoSaathi ko apne hisaab se chuniye");
    expect(setup.getByRole("heading", { level: 1 })).toHaveFocus();
    expect(setup.getAllByRole("radio")).toHaveLength(3);
    const modes = setup.getAllByRole("switch").filter((s) => s.getAttribute("aria-describedby")?.startsWith("mode-desc"));
    expect(modes).toHaveLength(4);
    expect(setup.getByText(/Sirf tab sunta hai jab yeh tab Chrome mein khula ho/)).toBeInTheDocument();
    expect(setup.getByText(/inke saath abhi poori jaanch nahi hui hai/)).toBeInTheDocument();
  });

  it("choose language and combined modes, then start: the profile is saved and applied", () => {
    render(<App />);
    const setup = within(screen.getByTestId("first-run"));
    fireEvent.click(setup.getByRole("radio", { name: "हिंदी" }));
    expect(screen.getByText("सुनोसाथी को अपने हिसाब से चुनिए")).toBeInTheDocument();
    fireEvent.click(setup.getByRole("switch", { name: /सिर्फ़ कैप्शन/ }));
    fireEvent.click(setup.getByRole("switch", { name: /आसान/ }));
    fireEvent.click(setup.getByRole("button", { name: "बड़े अक्षर" }));
    fireEvent.click(setup.getByRole("button", { name: "शुरू करें" }));
    expect(screen.queryByTestId("first-run")).not.toBeInTheDocument();
    expect(storedProfile()).toMatchObject({ setupDone: true, captions: true, simple: true, handsFree: false, textSize: 125 });
    expect(html()).toHaveClass("mode-captions", "mode-simple");
    expect(html().style.fontSize).toBe("125%");
  });

  it("keyboard: 1–4 toggle modes, Enter starts", () => {
    render(<App />);
    const dialog = screen.getByTestId("first-run");
    fireEvent.keyDown(dialog, { key: "2" });
    fireEvent.keyDown(dialog, { key: "3" });
    fireEvent.keyDown(dialog, { key: "3" });
    fireEvent.keyDown(dialog, { key: "Enter" });
    expect(storedProfile()).toMatchObject({ setupDone: true, screenReader: true, captions: false });
  });

  it("can be read aloud", () => {
    const synth = installSynth();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Sunkar samjhiye" }));
    // Chunks play one after another.
    act(() => {
      for (let i = 0; i < 50; i++) spoken(synth).at(-1)?.onend?.();
    });
    const text = spoken(synth).map((u) => u.text).join(" ");
    expect(text).toMatch(/हैंड्स-फ़्री|बिना हाथ/);
    expect(text).toMatch(/स्क्रीन रीडर/);
  });

  it("can be run again from Settings", () => {
    setProfile({});
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: /Shuruaati setup dobara/ }));
    expect(screen.getByTestId("first-run")).toBeInTheDocument();
  });

  it("starting with hands-free opens the mic on that click", () => {
    installRecognition();
    render(<App />);
    fireEvent.click(screen.getByRole("switch", { name: /Bina haath/ }));
    fireEvent.click(screen.getByRole("button", { name: "Shuru karein" }));
    expect(mic().started).toBe(true);
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
  });
});

/* ------------------------------------------------------------- hands-free */

describe("hands-free mode", () => {
  beforeEach(installRecognition);

  it("tries to open the mic on load and shows the keyboard shortcuts and big-target rules", () => {
    setProfile({ handsFree: true });
    render(<App />);
    expect(html()).toHaveClass("mode-handsfree");
    expect(mic().started).toBe(true);
    expect(screen.getByTestId("keys-hint")).toHaveTextContent("Space = mic");
    expect(css).toMatch(/\.mode-handsfree button[^{]*\{[^}]*min-height:\s*4\.5rem/);
    // 4.5rem wide, but never wider than its column (so 200% text does not push the bar off-screen).
    expect(css).toMatch(/\.mode-handsfree button\s*\{[^}]*min-width:\s*min\(4\.5rem,\s*100%\)/);
  });

  it("if Chrome refuses the automatic start, it says a tap is needed (not 'permission denied')", () => {
    setProfile({ handsFree: true });
    render(<App />);
    act(() => mic().onerror?.({ error: "not-allowed" }));
    expect(screen.getByTestId("action-text")).toHaveTextContent("Chrome ne mic apne aap chalu nahi karne diya.");
  });

  it("Space opens the mic, number keys run bottom-bar tasks, Esc stops", () => {
    setProfile({ handsFree: true });
    render(<App />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("activity")).toHaveTextContent("Mic band");
    fireEvent.keyDown(document.body, { key: " " });
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
    fireEvent.keyDown(document.body, { key: "3" });
    expect(openSpy).toHaveBeenCalledWith("https://www.youtube.com/");
    fireEvent.keyDown(document.body, { key: "1" });
    expect(screen.getByTestId("action-text")).toHaveTextContent("Kisko call karna hai?");
    expect(bar().getAllByRole("button")[0]).toHaveAttribute("aria-keyshortcuts", "1");
  });

  it("keys are ignored while typing", () => {
    setProfile({ handsFree: true });
    render(<App />);
    fireEvent.keyDown(box(), { key: "3" });
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("voice Haan/Nahi works inside the session", () => {
    setProfile({ handsFree: true });
    render(<App />);
    act(() => mic().onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "SunoSaathi Rahul ko call karo", confidence: 0.9 } }] }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    act(() => mic().onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "nahi", confidence: 0.9 } }] }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
  });
});

/* --------------------------------------------------------- screen reader */

describe("screen-reader friendly mode", () => {
  beforeEach(() => setProfile({ screenReader: true }));

  it("has landmarks and descriptive labels", () => {
    render(<App />);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Roz ke kaam" })).toBeInTheDocument();
    expect(bar().getByRole("button", { name: "Emergency" })).toHaveAccessibleDescription("112 par emergency call, pehle poocha jayega");
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pichhle commands/ })).toBeInTheDocument();
  });

  it("announces every result and moves focus to it", async () => {
    render(<App />);
    type("YouTube kholo");
    expect(announcer()).toHaveTextContent("YouTube kholna. YouTube khul gaya hai.");
    await act(() => new Promise((r) => requestAnimationFrame(() => r(null))));
    expect(screen.getByTestId("action-text")).toHaveFocus();
  });

  it("announces the confirmation, focuses Haan, and keyboard-only finishes the task", () => {
    render(<App />);
    box().focus();
    type("Rahul ko call karo");
    expect(announcer()).toHaveTextContent("Confirmation: Rahul ko call karein? Haan ke liye Y, Nahi ke liye N dabaiye.");
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByRole("button", { name: "Haan" })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(within(dialog).getByRole("button", { name: "Nahi" })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "y" });
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
    expect(announcer()).toHaveTextContent("Dialler khul gaya hai — Rahul.");
  });

  it("announces mic state changes", () => {
    installRecognition();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    expect(announcer()).toHaveTextContent("Wake word ka intezaar");
  });
});

/* ------------------------------------------------------------ captions */

describe("captions-only mode", () => {
  beforeEach(() => setProfile({ captions: true }));

  it("never speaks, shows a banner, and keeps the text box visible", () => {
    const synth = installSynth();
    render(<App />);
    expect(screen.getByTestId("captions-banner")).toHaveTextContent("app bolta nahi");
    type("Abhi kitna time hua hai?");
    expect(synth.speak).not.toHaveBeenCalled();
    expect(screen.getByTestId("action-text")).toHaveTextContent(/^Abhi/);
    expect(box()).toBeVisible();
  });

  it("shows a live transcript of what the user is saying, and a status chip with icon, colour and text", () => {
    installRecognition();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    const chip = screen.getByTestId("activity");
    expect(chip.querySelector("svg")).not.toBeNull();
    expect(chip).toHaveTextContent("Wake word ka intezaar");
    expect(chip.className).toMatch(/ring-ok/);
    act(() => mic().onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "suno saathi", confidence: 0.9 } }] }));
    act(() => mic().onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "Rahul ko" } }] }));
    expect(screen.getByTestId("interim")).toHaveTextContent("Rahul ko");
    expect(screen.getByTestId("activity").className).toMatch(/bg-red-600/);
  });

  it("a Hindi reminder shows as a full-screen flashing visual alert", () => {
    localStorage.setItem("sunosaathi:reminders", JSON.stringify([{ id: "r1", time: new Date(Date.now() - 1000).toISOString(), text: "दवा लेनी है", fired: false }]));
    render(<App />);
    const alert = screen.getByRole("alertdialog");
    expect(alert).toHaveClass("reminder-flash");
    expect(alert).toHaveTextContent("दवा लेनी है");
  });
});

/* -------------------------------------------------------------- simple */

describe("simple (elderly) mode", () => {
  beforeEach(() => setProfile({ simple: true }));

  it("shows big language buttons and only the six most common tasks", () => {
    render(<App />);
    expect(bar().getAllByRole("button").map((b) => b.textContent)).toEqual(["Call", "WhatsApp", "YouTube", "Google", "Reminder", "Emergency"]);
    expect(screen.getByRole("radiogroup").className).toMatch(/w-full/);
    expect(screen.getAllByRole("button", { name: /Sunna shuru karo/ })).toHaveLength(1);
  });

  it("gives a short polite reply and speaks more slowly", () => {
    const synth = installSynth();
    render(<App />);
    type("Tum kya kar sakte ho?");
    expect(screen.getByTestId("action-text")).toHaveTextContent("Aap boliye: “Rahul ko call karo”");
    expect(spoken(synth).at(-1)!.rate).toBeCloseTo(0.81, 2);
  });
});

/* ------------------------------------------------ text size and contrast */

describe("text size and high contrast", () => {
  it("text size goes 100–200% and is remembered", () => {
    setProfile({});
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const larger = screen.getByRole("button", { name: "Bade akshar" });
    for (let i = 0; i < 6; i++) fireEvent.click(larger);
    expect(screen.getByTestId("text-size")).toHaveTextContent("200%");
    expect(larger).toBeDisabled();
    expect(html().style.fontSize).toBe("200%");
    unmount();
    render(<App />);
    expect(html().style.fontSize).toBe("200%");
  });

  it("high contrast theme switches the colour tokens and is remembered", () => {
    setProfile({});
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("switch", { name: /Tez contrast/ }));
    expect(html()).toHaveAttribute("data-contrast", "high");
    expect(css).toMatch(/:root\[data-contrast="high"\]/);
    unmount();
    render(<App />);
    expect(html()).toHaveAttribute("data-contrast", "high");
  });

  it("modes combine", () => {
    setProfile({ handsFree: true, screenReader: true, captions: true, simple: true, highContrast: true, textSize: 150 });
    render(<App />);
    expect(html()).toHaveClass("mode-handsfree", "mode-screenreader", "mode-captions", "mode-simple");
    expect(html()).toHaveAttribute("data-contrast", "high");
    expect(html().style.fontSize).toBe("150%");
  });
});

/* ------------------------------------------- earphone mode (Bug 1, Bluetooth) */

describe("earphone mode", () => {
  it("is off by default; the Settings switch saves it and replies are spoken shorter", () => {
    const synth = installSynth();
    setProfile({});
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const sw = screen.getByRole("switch", { name: /Earphone mode/ });
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(sw).toHaveAccessibleDescription(/Bluetooth/);
    fireEvent.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    expect(storedProfile()).toMatchObject({ earphone: true });
    fireEvent.keyDown(screen.getByTestId("settings"), { key: "Escape" });

    // A long reply: the help text. Only the first sentences are spoken, but all of it stays on screen.
    act(() => {
      vi.useFakeTimers();
    });
    type("help");
    act(() => {
      vi.advanceTimersByTime(1_000);
      for (let i = 0; i < 50; i++) {
        spoken(synth).at(-1)?.onend?.();
        vi.advanceTimersByTime(10);
      }
    });
    vi.useRealTimers();
    const said = spoken(synth).map((u) => u.text).join(" ");
    const shown = screen.getByTestId("action-text").textContent ?? "";
    expect(said.length).toBeGreaterThan(0);
    expect(said.length).toBeLessThan(shown.length);
  });
});
