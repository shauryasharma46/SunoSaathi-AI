import { isStopPhrase, matchWake } from "./wake";

/** Minimal typing for the Web Speech API (not in TypeScript's DOM lib). */
export interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence?: number } }>;
}
export interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type RecognizerCtor = new () => Recognizer;

/**
 * off       – mic closed ("Mic band")
 * wake      – listening only for "SunoSaathi"
 * listening – in a conversation session: every final phrase is a command
 * speaking  – recognition paused while the app talks (no echo)
 */
export type LoopState = "off" | "wake" | "listening" | "speaking";
export type SessionEnd = "done" | "stop" | "silence";
export type MicError = "denied" | "noMic" | "network" | "failed";

export interface LoopEvents {
  onState(state: LoopState): void;
  onInterim(text: string): void;
  onCommand(text: string): void;
  onWake(): void;
  onSessionEnd(reason: SessionEnd): void;
  onLowConfidence(): void;
  onError(error: MicError): void;
}

export interface LoopOptions {
  silenceMs: number;
  backoffMs: number;
  maxBackoffMs: number;
  /** Final results with a reported confidence below this are asked again once. */
  lowConfidence: number;
  /** Quiet time after speech ends before the mic reopens. */
  reopenDelayMs: number;
}

/**
 * Gap between the end of a spoken reply and the mic reopening. Chrome fires `onend`
 * before the last audio has played, and opening the mic makes Bluetooth earphones
 * switch to low-quality call mode, so reopening at once cut off and garbled the tail.
 */
export const MIC_REOPEN_DELAY_MS = 500;
/** Earphone mode: a longer gap, so the earphones settle before the mic opens. */
export const EARPHONE_MIC_REOPEN_DELAY_MS = 1200;
/** Longest wait for recognition to report it has stopped before we speak anyway. */
export const MIC_RELEASE_TIMEOUT_MS = 400;

export const DEFAULT_LOOP_OPTIONS: LoopOptions = { silenceMs: 20_000, backoffMs: 300, maxBackoffMs: 5_000, lowConfidence: 0.4, reopenDelayMs: MIC_REOPEN_DELAY_MS };

export function recognizerCtor(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Hands-free listening inside an open Chrome tab. Chrome ends recognition on
 * its own (silence, ~60 s limits, network blips), so the loop restarts it with
 * a short, growing back-off. Only transcripts leave this class; no audio is kept.
 */
export class VoiceLoop {
  state: LoopState = "off";
  private rec: Recognizer | null = null;
  private session = false;
  private speaking = false;
  private askedAgain = false;
  private errorsInRow = 0;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private reopenTimer: ReturnType<typeof setTimeout> | null = null;
  private locale = "hi-IN";
  private reopenDelay: number;

  constructor(
    private readonly getCtor: () => RecognizerCtor | null,
    private readonly ev: LoopEvents,
    private readonly opts: LoopOptions = DEFAULT_LOOP_OPTIONS,
  ) {
    this.reopenDelay = opts.reopenDelayMs ?? MIC_REOPEN_DELAY_MS;
  }

  /** Earphone mode changes how long the mic waits after speech. */
  setReopenDelay(ms: number): void {
    this.reopenDelay = ms;
  }

  get inSession(): boolean {
    return this.session;
  }

  setLocale(locale: string): void {
    if (locale === this.locale) return;
    this.locale = locale;
    // Restart with the new language; onend schedules the restart.
    this.rec?.abort();
  }

  /** Needs a user gesture the first time (Chrome's mic rule). */
  start(): void {
    if (this.state !== "off") return;
    this.errorsInRow = 0;
    this.setState("wake");
    this.ensureRunning();
  }

  stop(): void {
    this.session = false;
    this.speaking = false;
    this.clearTimers();
    this.clearReopen();
    this.setState("off");
    const r = this.rec;
    this.rec = null;
    r?.abort();
  }

  /** Start a conversation without the wake word (tap-to-talk, "Bolkar jawab dein"). */
  beginSession(): void {
    if (this.state === "off") {
      this.setState("wake");
      this.ensureRunning();
    }
    this.session = true;
    this.askedAgain = false;
    if (!this.speaking) {
      this.setState("listening");
      this.armSilence();
    }
  }

  endSession(reason: SessionEnd = "done"): void {
    if (!this.session) return;
    this.session = false;
    this.clearSilence();
    this.ev.onSessionEnd(reason);
    if (!this.speaking && this.state !== "off") this.setState("wake");
  }

  /**
   * Called right before text-to-speech starts, so the app never hears itself.
   * `done` runs once recognition has really stopped (or at once if the mic was
   * closed), so speech never overlaps an open mic.
   */
  pauseForSpeech(done: () => void = () => {}): void {
    this.clearReopen();
    if (this.state === "off") return done();
    this.speaking = true;
    this.clearSilence();
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
    this.setState("speaking");
    const r = this.rec;
    this.rec = null;
    if (!r) return done();
    let called = false;
    const fin = () => {
      if (called) return;
      called = true;
      clearTimeout(t);
      done();
    };
    const t = setTimeout(fin, MIC_RELEASE_TIMEOUT_MS);
    const prevEnd = r.onend;
    r.onend = () => {
      prevEnd?.();
      fin();
    };
    try {
      r.abort();
    } catch {
      fin();
    }
  }

  /** Called when text-to-speech ends: reopen the mic after a short quiet gap (never at once). */
  resumeAfterSpeech(): void {
    if (!this.speaking || this.reopenTimer) return;
    this.reopenTimer = setTimeout(() => {
      this.reopenTimer = null;
      if (!this.speaking) return;
      this.speaking = false;
      if (this.state === "off") return;
      this.setState(this.session ? "listening" : "wake");
      if (this.session) this.armSilence();
      this.ensureRunning();
    }, this.reopenDelay);
  }

  /* ------------------------------------------------------------ internals */

  private get wantRunning(): boolean {
    return this.state !== "off" && !this.speaking;
  }

  private setState(s: LoopState): void {
    if (this.state === s) return;
    this.state = s;
    this.ev.onState(s);
  }

  private ensureRunning(): void {
    if (this.rec || !this.wantRunning) return;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    const Ctor = this.getCtor();
    if (!Ctor) return this.fail("failed");
    const r = new Ctor();
    r.lang = this.locale;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => this.rec === r && this.onResult(e);
    r.onerror = (e) => this.onError(e.error);
    r.onend = () => {
      if (this.rec === r) this.rec = null;
      this.scheduleRestart();
    };
    this.rec = r;
    try {
      r.start();
    } catch {
      this.rec = null;
      this.errorsInRow++;
      this.scheduleRestart();
    }
  }

  private scheduleRestart(): void {
    if (!this.wantRunning || this.rec || this.restartTimer) return;
    const delay = Math.min(this.opts.maxBackoffMs, this.opts.backoffMs * 2 ** Math.min(this.errorsInRow, 5));
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.ensureRunning();
    }, delay);
  }

  private onError(code: string): void {
    if (code === "not-allowed" || code === "service-not-allowed") return this.fail("denied");
    if (code === "audio-capture") return this.fail("noMic");
    if (code === "network") this.errorsInRow++;
    // "no-speech" and "aborted" are normal; onend restarts.
  }

  private fail(error: MicError): void {
    this.stop();
    this.ev.onError(error);
  }

  private onResult(e: RecognitionResultEvent): void {
    this.errorsInRow = 0;
    if (this.session) this.armSilence();
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const text = res[0].transcript.trim();
      if (!text) continue;
      if (res.isFinal) this.onFinal(text, res[0].confidence ?? 0);
      else interim += ` ${text}`;
    }
    // Interim words are shown only inside a session: ambient speech in wake mode is never displayed.
    if (this.session && interim.trim()) this.ev.onInterim(interim.trim());
  }

  private onFinal(text: string, confidence: number): void {
    if (this.speaking) return;
    if (!this.session) {
      const wake = matchWake(text);
      if (!wake) return;
      this.beginSession();
      if (wake.rest && /[\p{L}\p{N}]/u.test(wake.rest)) this.onSessionText(wake.rest, confidence);
      else this.ev.onWake();
      return;
    }
    this.onSessionText(text, confidence);
  }

  private onSessionText(text: string, confidence: number): void {
    if (isStopPhrase(text)) return this.endSession("stop");
    // Chrome reports 0 when it has no estimate; treat only real low scores as doubtful.
    if (confidence > 0 && confidence < this.opts.lowConfidence && !this.askedAgain) {
      this.askedAgain = true;
      this.ev.onLowConfidence();
      return;
    }
    this.askedAgain = false;
    this.ev.onCommand(text);
  }

  private armSilence(): void {
    this.clearSilence();
    this.silenceTimer = setTimeout(() => this.endSession("silence"), this.opts.silenceMs);
  }

  private clearSilence(): void {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
  }

  private clearReopen(): void {
    if (this.reopenTimer) clearTimeout(this.reopenTimer);
    this.reopenTimer = null;
  }

  private clearTimers(): void {
    this.clearSilence();
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = null;
  }
}
