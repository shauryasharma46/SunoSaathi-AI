import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chunkText, SpeechQueue } from "./speechQueue";

export const PITCH = 1.05;

/** Short sentences with natural pauses (kept for callers and tests). */
export const splitSentences = (text: string): string[] => chunkText(text, Number.MAX_SAFE_INTEGER);

interface Options {
  voice: SpeechSynthesisVoice | null;
  rate: number;
  enabled: boolean;
  /** Earphone mode: shorter replies and a longer quiet gap around the mic. */
  earphone?: boolean;
  /** Close the mic before speaking; call `done` once it has really stopped. */
  onPause?: (done: () => void) => void;
  /** Speech has ended (the mic reopens after its own delay). */
  onResume?: () => void;
  /** Local voice to retry with if a remote voice stalls. */
  fallback?: SpeechSynthesisVoice | null;
  /** Speech stalled with no working voice left; the reply stays on screen. */
  onTextOnly?: () => void;
}

/**
 * Text-to-speech for replies. Every spoken reply is also shown as text, and the
 * chunk being spoken is exposed as `caption`, so nothing is audio-only.
 * `speak` returns false when nothing could be spoken (the mic is then never paused).
 */
export function useSpeaker({ voice, rate, enabled, earphone = false, onPause, onResume, fallback = null, onTextOnly }: Options) {
  const [speaking, setSpeaking] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const hooks = useRef({ onPause, onResume, onTextOnly });
  hooks.current = { onPause, onResume, onTextOnly };

  const queue = useMemo(
    () =>
      new SpeechQueue(
        () => (typeof window !== "undefined" ? window.speechSynthesis : undefined),
        (text) => new SpeechSynthesisUtterance(text),
        {
          pause: (done) => {
            setSpeaking(true);
            if (hooks.current.onPause) hooks.current.onPause(done);
            else done();
          },
          resume: () => {
            setSpeaking(false);
            hooks.current.onResume?.();
          },
          onChunk: setCaption,
          onTextOnly: () => hooks.current.onTextOnly?.(),
        },
      ),
    [],
  );

  const cancel = useCallback(() => {
    queue.cancel();
    setSpeaking(false);
    setCaption(null);
  }, [queue]);

  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled, cancel]);
  useEffect(() => () => queue.cancel(), [queue]);

  const speak = useCallback(
    (text: string, opts: { force?: boolean } = {}): boolean => {
      if ((!enabled && !opts.force) || !text || !voice) return false;
      if (typeof SpeechSynthesisUtterance === "undefined") return false;
      return queue.speak(text, { voice, rate, pitch: PITCH, earphone, fallback });
    },
    [enabled, earphone, fallback, queue, rate, voice],
  );

  return { speak, cancel, speaking, caption };
}
