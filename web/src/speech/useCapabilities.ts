import { useEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n/types";
import { getVoices, probeCapabilities, type SpeechCapabilities } from "./capabilities";

/** Voices load asynchronously in Chrome, so re-read them on `voiceschanged`. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getVoices());
  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    const update = () => setVoices(getVoices());
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => synth.removeEventListener?.("voiceschanged", update);
  }, []);
  return voices;
}

export function useCapabilities(lang: Lang, voices: SpeechSynthesisVoice[], preferredURI: string | null): SpeechCapabilities {
  return useMemo(() => probeCapabilities(lang, voices, window, preferredURI), [lang, voices, preferredURI]);
}
