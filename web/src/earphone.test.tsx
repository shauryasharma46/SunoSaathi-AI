import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import App from "./App";
import { opener } from "./actions/opener";
import { bluetoothInput, looksBluetooth } from "./speech/bluetooth";
import { STRINGS } from "./i18n";

/* Task 2: Bluetooth earphone glitch. A page cannot choose the speech-recognition mic, so the app
   gives advice (tip card + one-time banner) and a reliable screen-only mode; it changes nothing by itself. */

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
const voices = [{ name: "Lekha", lang: "hi-IN", localService: true, default: false, voiceURI: "Lekha" }];
function installSynth() {
  const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => voices, addEventListener: vi.fn(), removeEventListener: vi.fn(), speaking: false, pending: false };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return synth;
}

class FakeRecognition {
  static all: FakeRecognition[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  started = false;
  aborted = false;
  stops = 0;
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
    this.stops++;
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onend?.();
  }
}
const mic = () => FakeRecognition.all.filter((r) => r.started && !r.aborted).at(-1);
const hear = (text: string) =>
  act(() => mic()!.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text, confidence: 0.9 } }] }));

type Dev = { kind: string; deviceId: string; label: string };
function installDevices(devices: Dev[]) {
  const listeners = new Set<() => void>();
  const md = {
    enumerateDevices: vi.fn(async () => devices),
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  Object.defineProperty(navigator, "mediaDevices", { value: md, configurable: true });
  return { md, fire: () => listeners.forEach((fn) => fn()), set: (d: Dev[]) => (devices = d) };
}

const AIRPODS: Dev[] = [
  { kind: "audioinput", deviceId: "default", label: "Default - AirPods Pro (Bluetooth)" },
  { kind: "audioinput", deviceId: "a1", label: "MacBook Pro Microphone (Built-in)" },
  { kind: "audiooutput", deviceId: "default", label: "Default - AirPods Pro (Bluetooth)" },
];
const BUILT_IN: Dev[] = [
  { kind: "audioinput", deviceId: "default", label: "Default - MacBook Pro Microphone (Built-in)" },
  { kind: "audioinput", deviceId: "a2", label: "AirPods Pro (Bluetooth)" },
  { kind: "audiooutput", deviceId: "default", label: "Default - AirPods Pro (Bluetooth)" },
];

beforeEach(() => {
  localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true }));
  vi.spyOn(opener, "open").mockImplementation(() => true);
  FakeRecognition.all = [];
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
  delete (navigator as unknown as Record<string, unknown>).mediaDevices;
});

describe("Bluetooth-looking microphone", () => {
  it.each(["AirPods Pro (Bluetooth)", "Galaxy Buds2 Pro", "boAt Rockerz 450", "Sony WH-1000XM4", "JBL Tune 510BT", "Headset (Jabra Elite 75t Hands-Free AG Audio)", "OnePlus Buds 3", "Bose QC45"])(
    "%s -> yes",
    (label) => expect(looksBluetooth(label)).toBe(true),
  );
  it.each(["MacBook Pro Microphone (Built-in)", "External Microphone (Built-in)", "Microphone Array (Realtek(R) Audio)", "USB Audio Device", "Studio Display Microphone"])(
    "%s -> no",
    (label) => expect(looksBluetooth(label)).toBe(false),
  );

  it("judges the default input only, and needs labels (mic permission)", () => {
    expect(bluetoothInput(AIRPODS)).toBe("AirPods Pro (Bluetooth)");
    expect(bluetoothInput(BUILT_IN)).toBeNull(); // the recommended setup: earbuds only for output
    expect(bluetoothInput(AIRPODS.map((d) => ({ ...d, label: "" })))).toBeNull();
    expect(bluetoothInput([{ kind: "audioinput", deviceId: "x", label: "Galaxy Buds2" }])).toBe("Galaxy Buds2"); // no "default" entry: first input
  });
});

describe("Earphone tip card in Settings", () => {
  it.each([
    ["hinglish", "Settings", "Bluetooth earphone mein awaaz kharab ho to Mac/phone ki Sound settings mein Input ko built-in microphone par rakhein, Output earphone par."],
    ["en", "Settings", STRINGS.en.settings.earphoneTip],
    ["hi", "सेटिंग", STRINGS.hi.settings.earphoneTip],
  ] as const)("%s", (lang, settings, text) => {
    localStorage.setItem("sunosaathi:lang", JSON.stringify(lang));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: settings }));
    const tip = screen.getByTestId("earphone-tip");
    expect(tip).toHaveTextContent(text);
    expect(tip).toHaveTextContent("System Settings → Sound → Input");
    expect(tip.textContent).not.toMatch(/fix|theek kar|ठीक कर/i);
  });

  it("the spoken-replies switch explains that off means screen only", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    const sw = screen.getByRole("switch", { name: /Bolkar jawab/ });
    expect(sw).toHaveAccessibleDescription(/sirf screen par/);
  });
});

describe("one-time banner after mic permission", () => {
  it("shows the device and the tip when the default mic looks like Bluetooth; changes no setting", async () => {
    installSynth();
    const dev = installDevices(AIRPODS);
    render(<App />);
    expect(dev.md.enumerateDevices).not.toHaveBeenCalled(); // not before the mic is in use
    expect(screen.queryByTestId("earphone-banner")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    const banner = await screen.findByTestId("earphone-banner");
    expect(banner).toHaveTextContent("Aapka mic Bluetooth earphone lagta hai (AirPods Pro (Bluetooth)).");
    expect(banner).toHaveTextContent(STRINGS.hinglish.settings.earphoneTip);
    expect(JSON.parse(localStorage.getItem("sunosaathi:speech") ?? "true")).toBe(true);
    expect(JSON.parse(localStorage.getItem("sunosaathi:profile")!).earphone ?? false).toBe(false);
  });

  it("'Theek hai' dismisses it for good", async () => {
    installSynth();
    installDevices(AIRPODS);
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    fireEvent.click(within(await screen.findByTestId("earphone-banner")).getByRole("button", { name: "Theek hai" }));
    expect(screen.queryByTestId("earphone-banner")).not.toBeInTheDocument();
    unmount();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(screen.queryByTestId("earphone-banner")).not.toBeInTheDocument();
  });

  it("built-in mic as input (earbuds only for output): no banner", async () => {
    installSynth();
    const dev = installDevices(BUILT_IN);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    await waitFor(() => expect(dev.md.enumerateDevices).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(screen.queryByTestId("earphone-banner")).not.toBeInTheDocument();
  });

  it("earbuds connected later (devicechange) still show the tip once", async () => {
    installSynth();
    const dev = installDevices(BUILT_IN);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    dev.set(AIRPODS);
    act(() => dev.fire());
    expect(await screen.findByTestId("earphone-banner")).toBeInTheDocument();
  });

  it("'Bolkar jawab band karein' turns spoken replies off only when pressed", async () => {
    const synth = installSynth();
    installDevices(AIRPODS);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    fireEvent.click(within(await screen.findByTestId("earphone-banner")).getByRole("button", { name: /Bolkar jawab band karein/ }));
    expect(screen.queryByTestId("earphone-banner")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("sunosaathi:speech")!)).toBe(false);
    synth.speak.mockClear();
    hear("suno saathi");
    hear("Abhi kitna time hua hai?");
    expect(synth.speak).not.toHaveBeenCalled();
  });
});

describe("screen-only replies work end to end when audio is unreliable", () => {
  it.each([
    ["spoken replies off", () => localStorage.setItem("sunosaathi:speech", "false")],
    ["captions-only mode", () => localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true, captions: true }))],
  ])("%s: wake word, command, voice Haan; nothing spoken and the mic is never closed for speech", (_label, setup) => {
    setup();
    const synth = installSynth();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));
    const first = mic()!;
    hear("suno saathi");
    expect(mic()).toBe(first); // no pause for a spoken greeting
    hear("Rahul ko call karo");
    expect(within(screen.getByRole("alertdialog")).getByRole("heading")).toHaveTextContent("Rahul ko call karein?");
    hear("haan");
    expect(opener.open).toHaveBeenCalledWith("tel:+919800000001");
    expect(screen.getByTestId("action-text")).toHaveTextContent("Dialler khul gaya hai — Rahul.");
    expect(synth.speak).not.toHaveBeenCalled();
    expect(FakeRecognition.all.reduce((n, r) => n + r.stops, 0)).toBe(0);
    expect(screen.queryByTestId("spoken-caption")).not.toBeInTheDocument();
  });
});
