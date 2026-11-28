import { useEffect, useMemo, useState } from "react";
import type { Lang } from "../i18n/types";
import { getVoices, probeCapabilities, type SpeechCapabilities } from "./capabilities";

/** Voices load asynchronously in Chrome, so re-probe on `voiceschanged`. */
export function useCapabilities(lang: Lang): SpeechCapabilities {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getVoices());

  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    const update = () => setVoices(getVoices());
    update();
    synth.addEventListener?.("voiceschanged", update);
    return () => synth.removeEventListener?.("voiceschanged", update);
  }, []);

  return useMemo(() => probeCapabilities(lang, voices), [lang, voices]);
}
