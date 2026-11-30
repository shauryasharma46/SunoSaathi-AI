/**
 * Speaks a reply as short chunks, one after another.
 *
 * Why (Bluetooth earphones on Chrome glitched):
 * - One chunk at a time: Chrome stalls or cuts off long or deeply queued utterances.
 * - Each chunk has its own safety timeout, so a missing `onend` can never freeze the app.
 * - `cancel()` is called only when something is actually playing; cancel-then-speak in
 *   a row garbles the first words in Chrome.
 * - Before the first word we wait until the mic has really closed (`pause(done)`), so
 *   earphones are out of low-quality call mode before audio starts.
 * - Remote voices (Chrome's "Google …", localService false) stall or cut off more often:
 *   they get about one sentence per chunk, a start timeout, and on a stall we cancel and
 *   retry once with the next best local voice; if that also stalls, we stop speaking and
 *   the reply stays on screen (text only).
 */

/** Longest chunk spoken in one utterance (characters). */
export const MAX_CHUNK_CHARS = 140;
/** Earphone mode: shorter chunks… */
export const EARPHONE_MAX_CHUNK_CHARS = 90;
/** …and at most this many sentences spoken (the full reply is always on screen). */
export const EARPHONE_MAX_SENTENCES = 2;
/** Earphone mode: extra quiet time after the mic closes, before the first word. */
export const EARPHONE_PRE_SPEECH_GAP_MS = 300;
/** Safety timeout per chunk: base plus time per character (divided by the speech rate). */
export const CHUNK_TIMEOUT_BASE_MS = 2500;
export const CHUNK_TIMEOUT_PER_CHAR_MS = 110;
/** Remote voices: about one sentence per utterance. */
export const REMOTE_MAX_CHUNK_CHARS = 100;
/** Remote voices (and the retry voice): no onstart within this time counts as a stall. */
export const STALL_START_TIMEOUT_MS = 3000;

export interface SynthLike {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
  readonly speaking?: boolean;
  readonly pending?: boolean;
}

export interface QueueHooks {
  /** Close the mic; call `done` once it has really stopped (or straight away if it was closed). */
  pause(done: () => void): void;
  /** Speech has ended: the mic may reopen (after its own delay). */
  resume(): void;
  /** The text being spoken now (for the on-screen caption), or null when silent. */
  onChunk(text: string | null): void;
  /** Speech stalled and no working voice was left: the reply stays on screen only. */
  onTextOnly?(): void;
}

export interface SpeakSettings {
  voice: SpeechSynthesisVoice;
  rate: number;
  pitch: number;
  earphone: boolean;
  /** Local voice to retry with if a remote voice stalls. */
  fallback?: SpeechSynthesisVoice | null;
  /** Internal: this is already the retry voice, so a second stall means text only. */
  retried?: boolean;
}

const isRemoteVoice = (v: SpeechSynthesisVoice) => v.localService === false;

/** Split into sentences, then cut any long sentence at commas/spaces so no chunk exceeds `max`. */
export function chunkText(text: string, max = MAX_CHUNK_CHARS): string[] {
  const sentences = text
    .replace(/[“”"]/g, "")
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const s of sentences) {
    if (s.length <= max) {
      out.push(s);
      continue;
    }
    let rest = s;
    while (rest.length > max) {
      const window = rest.slice(0, max + 1);
      let cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf("، "));
      if (cut < max / 3) cut = window.lastIndexOf(" ");
      if (cut <= 0) cut = max;
      out.push(rest.slice(0, cut + (rest[cut] === "," ? 1 : 0)).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** What actually gets spoken: earphone mode keeps it to the first sentences, in shorter chunks. */
export function spokenChunks(text: string, earphone: boolean, remote = false): string[] {
  const max = Math.min(earphone ? EARPHONE_MAX_CHUNK_CHARS : MAX_CHUNK_CHARS, remote ? REMOTE_MAX_CHUNK_CHARS : Infinity);
  if (!earphone) return chunkText(text, max);
  const firstSentences = chunkText(text, Number.MAX_SAFE_INTEGER).slice(0, EARPHONE_MAX_SENTENCES).join(" ");
  return chunkText(firstSentences, max);
}

export const chunkTimeoutMs = (chunk: string, rate: number) => CHUNK_TIMEOUT_BASE_MS + (chunk.length * CHUNK_TIMEOUT_PER_CHAR_MS) / Math.max(0.5, rate);

export class SpeechQueue {
  private gen = 0;
  private active = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly synth: () => SynthLike | undefined,
    private readonly makeUtterance: (text: string) => SpeechSynthesisUtterance,
    private readonly hooks: QueueHooks,
  ) {}

  get isActive(): boolean {
    return this.active;
  }

  /** Returns false when nothing could be spoken (the mic is then never paused). */
  speak(text: string, s: SpeakSettings): boolean {
    const synth = this.synth();
    if (!synth || !text) return false;
    const chunks = spokenChunks(text, s.earphone, isRemoteVoice(s.voice));
    if (!chunks.length) return false;

    const g = ++this.gen;
    this.clearTimer();
    // Only interrupt when something is really playing or queued.
    if (synth.speaking || synth.pending) this.safeCancel(synth);
    const wasActive = this.active;
    this.active = true;

    const begin = () => {
      if (g !== this.gen) return;
      if (s.earphone && !wasActive) {
        this.timer = setTimeout(() => this.next(g, chunks, 0, s), EARPHONE_PRE_SPEECH_GAP_MS);
      } else this.next(g, chunks, 0, s);
    };
    // Already paused for an earlier reply: the mic is closed, go straight on.
    if (wasActive) begin();
    else this.hooks.pause(begin);
    return true;
  }

  /** Stop speaking now. Resumes the mic only if we were speaking. */
  cancel(): void {
    const was = this.active;
    this.gen++;
    this.active = false;
    this.clearTimer();
    const synth = this.synth();
    if (synth && (was || synth.speaking || synth.pending)) this.safeCancel(synth);
    if (was) {
      this.hooks.onChunk(null);
      this.hooks.resume();
    }
  }

  private next(g: number, chunks: string[], i: number, s: SpeakSettings): void {
    if (g !== this.gen) return;
    this.clearTimer();
    if (i >= chunks.length) return this.finish(g);
    const synth = this.synth();
    if (!synth) return this.finish(g);
    const chunk = chunks[i];
    let moved = false;
    const go = () => {
      if (moved) return;
      moved = true;
      this.next(g, chunks, i + 1, s);
    };
    // Remote voices and the retry voice are watched for stalls; local voices just move on.
    const watched = isRemoteVoice(s.voice) || !!s.retried;
    const stall = () => {
      if (moved || g !== this.gen) return;
      moved = true;
      this.clearTimer();
      this.safeCancel(synth);
      const fb = s.fallback;
      if (!s.retried && fb && !isRemoteVoice(fb) && fb !== s.voice) {
        // Retry this chunk once with the local voice, and keep it for the rest of the reply.
        this.next(g, chunks, i, { ...s, voice: fb, fallback: null, retried: true });
      } else {
        this.hooks.onTextOnly?.();
        this.finish(g);
      }
    };
    const u = this.makeUtterance(chunk);
    u.voice = s.voice;
    u.lang = s.voice.lang;
    u.rate = s.rate;
    u.pitch = s.pitch;
    u.onend = go;
    u.onerror = watched ? stall : go;
    if (watched) {
      u.onstart = () => {
        if (this.startTimer) clearTimeout(this.startTimer);
        this.startTimer = null;
      };
      this.startTimer = setTimeout(stall, STALL_START_TIMEOUT_MS);
    }
    this.hooks.onChunk(chunk);
    // A missing onend (a known Chrome bug) moves on after a generous estimate;
    // for a watched voice it counts as a stall.
    this.timer = setTimeout(watched ? stall : go, chunkTimeoutMs(chunk, s.rate));
    try {
      synth.speak(u);
    } catch {
      if (watched) stall();
      else go();
    }
  }

  private finish(g: number): void {
    if (g !== this.gen || !this.active) return;
    this.active = false;
    this.clearTimer();
    this.hooks.onChunk(null);
    this.hooks.resume();
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.startTimer) clearTimeout(this.startTimer);
    this.timer = null;
    this.startTimer = null;
  }

  private safeCancel(synth: SynthLike): void {
    try {
      synth.cancel();
    } catch {
      /* ignore */
    }
  }
}
