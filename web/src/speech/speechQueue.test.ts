import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  chunkText,
  chunkTimeoutMs,
  EARPHONE_MAX_CHUNK_CHARS,
  EARPHONE_MAX_SENTENCES,
  EARPHONE_PRE_SPEECH_GAP_MS,
  MAX_CHUNK_CHARS,
  REMOTE_MAX_CHUNK_CHARS,
  STALL_START_TIMEOUT_MS,
  SpeechQueue,
  spokenChunks,
  type SynthLike,
} from "./speechQueue";

/* Bug 1: replies glitched on Bluetooth earphones (Mac Chrome). */

interface FakeU {
  text: string;
  voice: unknown;
  lang: string;
  rate: number;
  pitch: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

function setup(opts: { speaking?: boolean } = {}) {
  const spoken: FakeU[] = [];
  const synth: SynthLike & { speaking: boolean; pending: boolean; cancel: ReturnType<typeof vi.fn> } = {
    speaking: opts.speaking ?? false,
    pending: false,
    speak: (u) => void spoken.push(u as unknown as FakeU),
    cancel: vi.fn(),
  };
  const events: string[] = [];
  let release: (() => void) | null = null;
  const hooks = {
    pause: vi.fn((done: () => void) => {
      events.push("pause");
      release = done;
    }),
    resume: vi.fn(() => events.push("resume")),
    onChunk: vi.fn((t: string | null) => events.push(t === null ? "caption:off" : `caption:${t}`)),
    onTextOnly: vi.fn(() => events.push("textOnly")),
  };
  const q = new SpeechQueue(
    () => synth,
    (text) => ({ text, voice: null, lang: "", rate: 1, pitch: 1, onstart: null, onend: null, onerror: null }) as unknown as SpeechSynthesisUtterance,
    hooks,
  );
  const voice = { lang: "hi-IN", name: "Lekha" } as SpeechSynthesisVoice;
  const settings = { voice, rate: 1, pitch: 1, earphone: false };
  return { q, synth, spoken, hooks, events, settings, releaseMic: () => release?.() };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("chunking", () => {
  it("splits into sentences (Hindi danda too)", () => {
    expect(chunkText("Rahul ko call karein? Haan ya Nahi. ठीक है। चलिए")).toEqual(["Rahul ko call karein?", "Haan ya Nahi.", "ठीक है।", "चलिए"]);
  });

  it("cuts long sentences at commas or spaces, never over the limit", () => {
    const long = Array.from({ length: 40 }, (_, i) => `shabd${i}`).join(" ") + ", aur phir " + "x ".repeat(60);
    const chunks = chunkText(long);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
    expect(chunks.join(" ").replace(/\s+/g, " ")).toBe(long.trim().replace(/\s+/g, " "));
  });

  it("earphone mode speaks only the first sentences, in shorter chunks", () => {
    const text = "Pehla vakya. Doosra vakya. Teesra vakya. Chautha vakya.";
    expect(spokenChunks(text, true)).toEqual(["Pehla vakya.", "Doosra vakya."].slice(0, EARPHONE_MAX_SENTENCES));
    const long = "a ".repeat(200);
    for (const c of spokenChunks(long, true)) expect(c.length).toBeLessThanOrEqual(EARPHONE_MAX_CHUNK_CHARS);
    expect(spokenChunks(text, false)).toHaveLength(4);
  });
});

describe("speaking", () => {
  it("waits for the mic to close, then speaks one chunk at a time", () => {
    const { q, spoken, events, settings, releaseMic } = setup();
    expect(q.speak("Ek. Do. Teen.", settings)).toBe(true);
    expect(events).toEqual(["pause"]);
    expect(spoken).toHaveLength(0); // nothing plays while the mic is still open
    releaseMic();
    expect(spoken.map((u) => u.text)).toEqual(["Ek."]);
    spoken[0].onend!();
    expect(spoken.map((u) => u.text)).toEqual(["Ek.", "Do."]);
    spoken[1].onend!();
    spoken[2].onend!();
    expect(events).toEqual(["pause", "caption:Ek.", "caption:Do.", "caption:Teen.", "caption:off", "resume"]);
  });

  it("a missing onend never freezes the app: each chunk has a safety timeout", () => {
    const { q, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek. Do.", settings);
    releaseMic();
    vi.advanceTimersByTime(chunkTimeoutMs("Ek.", 1));
    expect(spoken.map((u) => u.text)).toEqual(["Ek.", "Do."]);
    vi.advanceTimersByTime(chunkTimeoutMs("Do.", 1));
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });

  it("onend and the timeout together still advance only once", () => {
    const { q, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek. Do.", settings);
    releaseMic();
    spoken[0].onend!();
    spoken[0].onend!();
    vi.advanceTimersByTime(60_000);
    expect(spoken).toHaveLength(2);
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });

  it("an onerror moves on like onend", () => {
    const { q, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek.", settings);
    releaseMic();
    spoken[0].onerror!();
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });
});

describe("cancel only when needed", () => {
  it("does not call speechSynthesis.cancel() before a reply when nothing is playing", () => {
    const { q, synth, settings, releaseMic } = setup();
    q.speak("Namaste.", settings);
    releaseMic();
    expect(synth.cancel).not.toHaveBeenCalled();
  });

  it("cancels when something is still playing", () => {
    const { q, synth, settings } = setup({ speaking: true });
    q.speak("Namaste.", settings);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
  });

  it("a new reply interrupts the old one without reopening the mic in between", () => {
    const { q, spoken, hooks, settings, releaseMic, synth } = setup();
    q.speak("Pehla jawab. Lamba hai.", settings);
    releaseMic();
    synth.speaking = true;
    q.speak("Naya jawab.", settings);
    expect(hooks.pause).toHaveBeenCalledTimes(1);
    expect(hooks.resume).not.toHaveBeenCalled();
    expect(spoken.at(-1)!.text).toBe("Naya jawab.");
    spoken[0].onend!(); // a late event from the old reply is ignored
    expect(spoken.at(-1)!.text).toBe("Naya jawab.");
    spoken.at(-1)!.onend!();
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });

  it("cancel() while idle does not touch speechSynthesis or the mic", () => {
    const { q, synth, hooks } = setup();
    q.cancel();
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(hooks.resume).not.toHaveBeenCalled();
  });
});

describe("earphone mode", () => {
  it("adds a quiet gap after the mic closes, before the first word", () => {
    const { q, spoken, settings, releaseMic } = setup();
    q.speak("Namaste. Kaise hain? Sab theek? Aur?", { ...settings, earphone: true });
    releaseMic();
    expect(spoken).toHaveLength(0);
    vi.advanceTimersByTime(EARPHONE_PRE_SPEECH_GAP_MS);
    expect(spoken.map((u) => u.text)).toEqual(["Namaste."]);
    spoken[0].onend!();
    spoken[1].onend!();
    expect(spoken).toHaveLength(EARPHONE_MAX_SENTENCES);
  });
});

describe("remote (online) voices", () => {
  const google = { lang: "hi-IN", name: "Google हिन्दी", localService: false } as SpeechSynthesisVoice;
  const lekha = { lang: "hi-IN", name: "Lekha", localService: true } as SpeechSynthesisVoice;
  const long = "Pehla vakya thoda lamba hai, ismein kai shabd hain aur yeh aage bhi chalta rehta hai taaki sau akshar se zyada ho jaaye. Doosra.";

  it("speak about one sentence per chunk (shorter limit)", () => {
    expect(REMOTE_MAX_CHUNK_CHARS).toBeLessThan(MAX_CHUNK_CHARS);
    for (const c of spokenChunks(long, false, true)) expect(c.length).toBeLessThanOrEqual(REMOTE_MAX_CHUNK_CHARS);
    expect(spokenChunks(long, false, true).length).toBeGreaterThan(spokenChunks(long, false, false).length);
  });

  it("a remote voice that never starts is cancelled and the chunk retried once with the local fallback", () => {
    const { q, synth, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek. Do.", { ...settings, voice: google, fallback: lekha });
    releaseMic();
    expect(spoken.map((u) => [u.text, (u.voice as SpeechSynthesisVoice).name])).toEqual([["Ek.", "Google हिन्दी"]]);
    vi.advanceTimersByTime(STALL_START_TIMEOUT_MS);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(spoken.map((u) => [u.text, (u.voice as SpeechSynthesisVoice).name]).at(-1)).toEqual(["Ek.", "Lekha"]);
    spoken.at(-1)!.onstart!();
    spoken.at(-1)!.onend!();
    expect(spoken.at(-1)!.text).toBe("Do.");
    expect((spoken.at(-1)!.voice as SpeechSynthesisVoice).name).toBe("Lekha"); // rest of the reply stays local
    spoken[0].onend?.(); // a late event from the cancelled utterance is ignored
    expect(spoken).toHaveLength(3);
    spoken.at(-1)!.onstart!();
    spoken.at(-1)!.onend!();
    expect(hooks.resume).toHaveBeenCalledTimes(1);
    expect(hooks.onTextOnly).not.toHaveBeenCalled();
  });

  it("if the retry voice stalls too, stop speaking: text only, and the mic resumes", () => {
    const { q, spoken, hooks, events, settings, releaseMic } = setup();
    q.speak("Ek. Do.", { ...settings, voice: google, fallback: lekha });
    releaseMic();
    vi.advanceTimersByTime(STALL_START_TIMEOUT_MS);
    vi.advanceTimersByTime(STALL_START_TIMEOUT_MS);
    expect(spoken).toHaveLength(2);
    expect(hooks.onTextOnly).toHaveBeenCalledTimes(1);
    expect(events.slice(-3)).toEqual(["textOnly", "caption:off", "resume"]);
  });

  it("no local fallback: a stall goes straight to text only", () => {
    const { q, hooks, settings, releaseMic } = setup();
    q.speak("Ek.", { ...settings, voice: google, fallback: null });
    releaseMic();
    vi.advanceTimersByTime(STALL_START_TIMEOUT_MS);
    expect(hooks.onTextOnly).toHaveBeenCalledTimes(1);
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });

  it("an error from a remote voice counts as a stall", () => {
    const { q, spoken, settings, releaseMic } = setup();
    q.speak("Ek.", { ...settings, voice: google, fallback: lekha });
    releaseMic();
    spoken[0].onerror!();
    expect((spoken.at(-1)!.voice as SpeechSynthesisVoice).name).toBe("Lekha");
  });

  it("a remote voice that starts and ends normally is not retried", () => {
    const { q, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek. Do.", { ...settings, voice: google, fallback: lekha });
    releaseMic();
    spoken[0].onstart!();
    vi.advanceTimersByTime(chunkTimeoutMs("Ek.", 1) - 100); // started, still inside its safety timeout
    spoken[0].onend!();
    spoken[1].onstart!();
    spoken[1].onend!();
    expect(spoken.map((u) => (u.voice as SpeechSynthesisVoice).name)).toEqual(["Google हिन्दी", "Google हिन्दी"]);
    expect(hooks.onTextOnly).not.toHaveBeenCalled();
    expect(hooks.resume).toHaveBeenCalledTimes(1);
  });

  it("local voices keep the old behaviour: a missing onend just moves on", () => {
    const { q, spoken, hooks, settings, releaseMic } = setup();
    q.speak("Ek. Do.", { ...settings, voice: lekha, fallback: null });
    releaseMic();
    vi.advanceTimersByTime(chunkTimeoutMs("Ek.", 1));
    expect(spoken.map((u) => u.text)).toEqual(["Ek.", "Do."]);
    expect(hooks.onTextOnly).not.toHaveBeenCalled();
  });
});
