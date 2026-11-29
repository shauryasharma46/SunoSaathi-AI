import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { EARPHONE_MIC_REOPEN_DELAY_MS, MIC_RELEASE_TIMEOUT_MS, MIC_REOPEN_DELAY_MS, VoiceLoop, type LoopEvents, type LoopState, type Recognizer } from "./voiceLoop";

/** Fake Chrome recognizer: records instances so tests can drive results, errors and ends. */
class FakeRec implements Recognizer {
  static all: FakeRec[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: Recognizer["onresult"] = null;
  onerror: Recognizer["onerror"] = null;
  onend: Recognizer["onend"] = null;
  started = false;
  aborted = false;
  constructor() {
    FakeRec.all.push(this);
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
  /** Simulate Chrome delivering a final phrase. */
  final(text: string, confidence = 0.9) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text, confidence } }] });
  }
  interim(text: string) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: text } }] });
  }
  end() {
    this.onend?.();
  }
}
const last = () => FakeRec.all[FakeRec.all.length - 1];
const live = () => FakeRec.all.filter((r) => r.started && !r.aborted);

function setup() {
  const states: LoopState[] = [];
  const ev = {
    onState: vi.fn((s: LoopState) => states.push(s)),
    onInterim: vi.fn(),
    onCommand: vi.fn(),
    onWake: vi.fn(),
    onSessionEnd: vi.fn(),
    onLowConfidence: vi.fn(),
    onError: vi.fn(),
  } satisfies LoopEvents;
  const loop = new VoiceLoop(() => FakeRec, ev, { silenceMs: 20_000, backoffMs: 300, maxBackoffMs: 5_000, lowConfidence: 0.4, reopenDelayMs: MIC_REOPEN_DELAY_MS });
  return { loop, ev, states };
}

beforeEach(() => {
  FakeRec.all = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("wake mode", () => {
  it("start() opens continuous recognition and waits for the wake word", () => {
    const { loop, ev } = setup();
    loop.start();
    expect(loop.state).toBe("wake");
    expect(last().continuous).toBe(true);
    expect(last().started).toBe(true);
    last().final("Rahul ko call karo");
    expect(ev.onCommand).not.toHaveBeenCalled();
  });

  it("wake word alone starts a session", () => {
    const { loop, ev } = setup();
    loop.start();
    last().final("suno saathi");
    expect(loop.state).toBe("listening");
    expect(ev.onWake).toHaveBeenCalledOnce();
    last().final("Rahul ko call karo");
    expect(ev.onCommand).toHaveBeenCalledWith("Rahul ko call karo");
  });

  it("wake word plus command in one sentence runs the command", () => {
    const { loop, ev } = setup();
    loop.start();
    last().final("सुनो साथी राहुल को कॉल करो");
    expect(ev.onWake).not.toHaveBeenCalled();
    expect(ev.onCommand).toHaveBeenCalledWith("राहुल को कॉल करो");
    expect(loop.inSession).toBe(true);
  });

  it("interim words are never reported outside a session", () => {
    const { loop, ev } = setup();
    loop.start();
    last().interim("kuch bhi");
    expect(ev.onInterim).not.toHaveBeenCalled();
    loop.beginSession();
    last().interim("Rahul ko");
    expect(ev.onInterim).toHaveBeenCalledWith("Rahul ko");
  });
});

describe("auto-restart", () => {
  it("restarts after Chrome ends recognition, with a short back-off", () => {
    const { loop } = setup();
    loop.start();
    const first = last();
    first.end();
    expect(FakeRec.all).toHaveLength(1);
    vi.advanceTimersByTime(299);
    expect(FakeRec.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeRec.all).toHaveLength(2);
    expect(last().started).toBe(true);
  });

  it("backs off longer on repeated network errors, and resets after a result", () => {
    const { loop } = setup();
    loop.start();
    last().onerror?.({ error: "network" });
    last().end();
    vi.advanceTimersByTime(599);
    expect(FakeRec.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeRec.all).toHaveLength(2);
    last().onerror?.({ error: "network" });
    last().end();
    vi.advanceTimersByTime(1199);
    expect(FakeRec.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeRec.all).toHaveLength(3);
    last().final("kuch");
    last().end();
    vi.advanceTimersByTime(300);
    expect(FakeRec.all).toHaveLength(4);
  });

  it("no-speech is normal: it just restarts", () => {
    const { loop, ev } = setup();
    loop.start();
    last().onerror?.({ error: "no-speech" });
    last().end();
    vi.advanceTimersByTime(300);
    expect(FakeRec.all).toHaveLength(2);
    expect(ev.onError).not.toHaveBeenCalled();
  });

  it("mic permission denied stops for good and reports it", () => {
    const { loop, ev } = setup();
    loop.start();
    last().onerror?.({ error: "not-allowed" });
    vi.advanceTimersByTime(10_000);
    expect(loop.state).toBe("off");
    expect(ev.onError).toHaveBeenCalledWith("denied");
    expect(FakeRec.all).toHaveLength(1);
  });

  it("stop() closes the mic and never restarts", () => {
    const { loop } = setup();
    loop.start();
    loop.stop();
    vi.advanceTimersByTime(10_000);
    expect(loop.state).toBe("off");
    expect(live()).toHaveLength(0);
  });
});

describe("session end", () => {
  it("ends when the task is done, back to wake-word listening", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    loop.endSession("done");
    expect(ev.onSessionEnd).toHaveBeenCalledWith("done");
    expect(loop.state).toBe("wake");
    last().final("Rahul ko call karo");
    expect(ev.onCommand).not.toHaveBeenCalled();
  });

  it.each(["bas", "band karo", "ruko", "stop", "रुको", "बस"])("ends on '%s'", (word) => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    last().final(word);
    expect(ev.onSessionEnd).toHaveBeenCalledWith("stop");
    expect(ev.onCommand).not.toHaveBeenCalled();
    expect(loop.state).toBe("wake");
  });

  it("ends after 20 seconds of silence; speech resets the clock", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    vi.advanceTimersByTime(15_000);
    last().interim("Rahul");
    vi.advanceTimersByTime(15_000);
    expect(ev.onSessionEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5_000);
    expect(ev.onSessionEnd).toHaveBeenCalledWith("silence");
    expect(loop.state).toBe("wake");
  });

  it("silence while the app is speaking does not count", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    loop.pauseForSpeech();
    vi.advanceTimersByTime(60_000);
    expect(ev.onSessionEnd).not.toHaveBeenCalled();
    loop.resumeAfterSpeech();
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS + 20_000);
    expect(ev.onSessionEnd).toHaveBeenCalledWith("silence");
  });
});

describe("no echo", () => {
  it("pauses recognition while speaking and resumes after the quiet gap", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    const before = last();
    loop.pauseForSpeech();
    expect(loop.state).toBe("speaking");
    expect(before.aborted).toBe(true);
    vi.advanceTimersByTime(10_000);
    expect(live()).toHaveLength(0);
    before.final("Rahul ko call karein? Haan ya Nahi?");
    expect(ev.onCommand).not.toHaveBeenCalled();
    loop.resumeAfterSpeech();
    // Never at once: Bluetooth earphones switch to call mode when the mic opens.
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS - 1);
    expect(loop.state).toBe("speaking");
    expect(live()).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(loop.state).toBe("listening");
    expect(live()).toHaveLength(1);
    last().final("haan");
    expect(ev.onCommand).toHaveBeenCalledWith("haan");
  });

  it("a session that ended during speech resumes in wake mode", () => {
    const { loop } = setup();
    loop.start();
    loop.beginSession();
    loop.pauseForSpeech();
    loop.endSession("done");
    expect(loop.state).toBe("speaking");
    loop.resumeAfterSpeech();
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS);
    expect(loop.state).toBe("wake");
  });

  it("speech starts only after recognition has really ended", () => {
    const { loop } = setup();
    loop.start();
    const rec = last();
    // A recognizer that reports its end late, like Chrome does.
    rec.abort = function () {
      this.aborted = true;
    };
    const done = vi.fn();
    loop.pauseForSpeech(done);
    expect(done).not.toHaveBeenCalled();
    rec.onend?.();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("if recognition never reports its end, speech still starts after the release timeout", () => {
    const { loop } = setup();
    loop.start();
    last().abort = function () {
      this.aborted = true;
    };
    const done = vi.fn();
    loop.pauseForSpeech(done);
    vi.advanceTimersByTime(MIC_RELEASE_TIMEOUT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("a new reply during the quiet gap keeps the mic closed", () => {
    const { loop } = setup();
    loop.start();
    loop.pauseForSpeech();
    loop.resumeAfterSpeech();
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS / 2);
    loop.pauseForSpeech(); // the next reply starts before the gap is over
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS * 4);
    expect(loop.state).toBe("speaking");
    expect(live()).toHaveLength(0);
  });

  it("earphone mode waits longer before the mic reopens", () => {
    const { loop } = setup();
    loop.start();
    loop.setReopenDelay(EARPHONE_MIC_REOPEN_DELAY_MS);
    loop.pauseForSpeech();
    loop.resumeAfterSpeech();
    vi.advanceTimersByTime(EARPHONE_MIC_REOPEN_DELAY_MS - 1);
    expect(live()).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(loop.state).toBe("wake");
    expect(live()).toHaveLength(1);
  });

  it("Stop during the quiet gap leaves the mic off", () => {
    const { loop } = setup();
    loop.start();
    loop.pauseForSpeech();
    loop.resumeAfterSpeech();
    loop.stop();
    vi.advanceTimersByTime(MIC_REOPEN_DELAY_MS * 2);
    expect(loop.state).toBe("off");
    expect(live()).toHaveLength(0);
  });

  it("speaking while the mic is off does nothing", () => {
    const { loop } = setup();
    loop.pauseForSpeech();
    loop.resumeAfterSpeech();
    expect(loop.state).toBe("off");
    expect(FakeRec.all).toHaveLength(0);
  });
});

describe("low confidence", () => {
  it("asks once, then accepts", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    last().final("rahul ko kol", 0.2);
    expect(ev.onLowConfidence).toHaveBeenCalledOnce();
    expect(ev.onCommand).not.toHaveBeenCalled();
    last().final("rahul ko kol", 0.2);
    expect(ev.onCommand).toHaveBeenCalledWith("rahul ko kol");
  });

  it("confidence 0 (Chrome's 'unknown') is accepted", () => {
    const { loop, ev } = setup();
    loop.start();
    loop.beginSession();
    last().final("YouTube kholo", 0);
    expect(ev.onCommand).toHaveBeenCalledWith("YouTube kholo");
  });
});

describe("language", () => {
  it("restarts recognition in the new locale", () => {
    const { loop } = setup();
    loop.start();
    expect(last().lang).toBe("hi-IN");
    loop.setLocale("en-IN");
    vi.advanceTimersByTime(300);
    expect(last().lang).toBe("en-IN");
  });
});
