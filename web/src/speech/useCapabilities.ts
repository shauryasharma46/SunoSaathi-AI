import { useEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n/types";
import { getVoices, probeCapabilities, type SpeechCapabilities } from "./capabilities";
import { waitForVoices } from "./voices";

/**
 * Voices load asynchronously in Chrome. `ready` turns true once the list is
 * non-empty or the short timeout passed; the list keeps updating on
 * `voiceschanged`, and the voice is re-picked from it every time (never cached).
 */
export function useVoices(): { voices: SpeechSynthesisVoice[]; ready: boolean } {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getVoices());
  const [ready, setReady] = useState<boolean>(() => getVoices().length > 0);
  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) {
      setReady(true);
      return;
    }
    let alive = true;
    const update = () => alive && setVoices(getVoices());
    void waitForVoices(synth).then((list) => {
      if (!alive) return;
      setVoices(list);
      setReady(true);
    });
    synth.addEventListener?.("voiceschanged", update);
    return () => {
      alive = false;
      synth.removeEventListener?.("voiceschanged", update);
    };
  }, []);
  return { voices, ready };
}

export function useCapabilities(lang: Lang, voices: SpeechSynthesisVoice[], preferredURI: string | null, preferLocal = true): SpeechCapabilities {
  return useMemo(() => probeCapabilities(lang, voices, window, preferredURI, preferLocal), [lang, voices, preferredURI, preferLocal]);
}
