import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n/types";
import { voiceFor } from "./capabilities";

/**
 * Text-to-speech for replies. Every spoken reply is also shown as text, so
 * nothing is audio-only. Returns false when nothing could be spoken.
 */
export function useSpeaker(lang: Lang, voices: SpeechSynthesisVoice[], enabled: boolean) {
  const [speaking, setSpeaking] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  const cancel = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled, cancel]);

  const speak = useCallback(
    (text: string, force = false): boolean => {
      if ((!enabled && !force) || !text) return false;
      const synth = window.speechSynthesis;
      const voice = voiceFor(voices, lang);
      if (!synth || !voice || typeof SpeechSynthesisUtterance === "undefined") return false;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      u.onstart = () => setSpeaking(true);
      u.onend = u.onerror = () => {
        if (current.current === u) setSpeaking(false);
      };
      current.current = u;
      synth.speak(u);
      return true;
    },
    [enabled, lang, voices],
  );

  return { speak, cancel, speaking };
}
