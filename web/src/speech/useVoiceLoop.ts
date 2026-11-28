import { useEffect, useMemo, useRef, useState } from "react";
import { SPEECH_LOCALE, type Lang } from "../i18n/types";
import { recognizerCtor, VoiceLoop, type LoopState, type MicError, type SessionEnd } from "./voiceLoop";

export interface VoiceLoopHandlers {
  onCommand: (text: string) => void;
  onWake: () => void;
  onSessionEnd: (reason: SessionEnd) => void;
  onLowConfidence: () => void;
  onError: (error: MicError) => void;
}

/** React wrapper around VoiceLoop: exposes state and live interim captions. */
export function useVoiceLoop(lang: Lang, handlers: VoiceLoopHandlers) {
  const [state, setState] = useState<LoopState>("off");
  const [interim, setInterim] = useState("");
  const h = useRef(handlers);
  h.current = handlers;

  const loop = useMemo(
    () =>
      new VoiceLoop(recognizerCtor, {
        onState: (s) => {
          setState(s);
          if (s !== "listening") setInterim("");
        },
        onInterim: setInterim,
        onCommand: (text) => {
          setInterim("");
          h.current.onCommand(text);
        },
        onWake: () => h.current.onWake(),
        onSessionEnd: (r) => h.current.onSessionEnd(r),
        onLowConfidence: () => h.current.onLowConfidence(),
        onError: (e) => h.current.onError(e),
      }),
    [],
  );

  useEffect(() => loop.setLocale(SPEECH_LOCALE[lang]), [loop, lang]);
  useEffect(() => () => loop.stop(), [loop]);

  return { loop, state, interim };
}
