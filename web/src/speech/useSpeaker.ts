import { useCallback, useEffect, useRef, useState } from "react";

export const PITCH = 1.05;

/** Short sentences with natural pauses: each sentence is its own utterance. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/[“”"]/g, "")
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

interface Options {
  voice: SpeechSynthesisVoice | null;
  rate: number;
  enabled: boolean;
  /** Called right before speaking (pause recognition) and after the last sentence ends (resume). */
  onPause?: () => void;
  onResume?: () => void;
}

/**
 * Text-to-speech for replies. Every spoken reply is also shown as text, so
 * nothing is audio-only. Returns false when nothing could be spoken, in which
 * case the mic is never paused.
 */
export function useSpeaker({ voice, rate, enabled, onPause, onResume }: Options) {
  const [speaking, setSpeaking] = useState(false);
  const gen = useRef(0);
  const active = useRef(false);
  const guard = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hooks = useRef({ onPause, onResume });
  hooks.current = { onPause, onResume };

  const finish = useCallback((g: number) => {
    if (g !== gen.current || !active.current) return;
    active.current = false;
    if (guard.current) clearTimeout(guard.current);
    guard.current = null;
    setSpeaking(false);
    hooks.current.onResume?.();
  }, []);

  const cancel = useCallback(() => {
    const was = active.current;
    gen.current++;
    active.current = false;
    if (guard.current) clearTimeout(guard.current);
    guard.current = null;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    setSpeaking(false);
    if (was) hooks.current.onResume?.();
  }, []);

  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled, cancel]);

  const speak = useCallback(
    (text: string, opts: { force?: boolean } = {}): boolean => {
      if ((!enabled && !opts.force) || !text || !voice) return false;
      const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") return false;
      const chunks = splitSentences(text);
      if (!chunks.length) return false;

      const g = ++gen.current;
      synth.cancel();
      // Pause the mic before the first word so the app never hears itself.
      if (!active.current) hooks.current.onPause?.();
      active.current = true;
      setSpeaking(true);
      if (guard.current) clearTimeout(guard.current);
      // Chrome sometimes never fires onend; never leave the mic paused forever.
      guard.current = setTimeout(() => finish(g), 2000 + (text.length * 90) / rate);

      let remaining = chunks.length;
      for (const chunk of chunks) {
        const u = new SpeechSynthesisUtterance(chunk);
        u.voice = voice;
        u.lang = voice.lang;
        u.rate = rate;
        u.pitch = PITCH;
        u.onend = u.onerror = () => {
          remaining -= 1;
          if (remaining <= 0) finish(g);
        };
        synth.speak(u);
      }
      return true;
    },
    [enabled, finish, rate, voice],
  );

  return { speak, cancel, speaking };
}
