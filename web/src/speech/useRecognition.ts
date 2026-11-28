import { useCallback, useEffect, useRef, useState } from "react";
import { SPEECH_LOCALE, type Lang } from "../i18n/types";

/** Minimal typing for the Web Speech API (not in TypeScript's DOM lib). */
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognizer {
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
type RecognizerCtor = new () => Recognizer;

export type MicError = "denied" | "noSpeech" | "noMic" | "network" | "failed";

/** Silence limit before we stop listening and say so. */
export const SILENCE_MS = 8000;

function ctor(): RecognizerCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function mapError(code: string): MicError {
  if (code === "not-allowed" || code === "service-not-allowed") return "denied";
  if (code === "no-speech") return "noSpeech";
  if (code === "audio-capture") return "noMic";
  if (code === "network") return "network";
  return "failed";
}

interface Options {
  lang: Lang;
  onFinal: (text: string) => void;
  onError: (error: MicError) => void;
}

/**
 * One utterance per press. Shows interim words live (captions of the user's
 * own speech), stops after 8 s of silence, and maps every failure to a message.
 * No audio is stored: only the transcript string leaves this hook.
 */
export function useRecognition({ lang, onFinal, onError }: Options) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef<Recognizer | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlers = useRef({ onFinal, onError });
  handlers.current = { onFinal, onError };

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const stop = useCallback(() => {
    clearTimer();
    rec.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = ctor();
    if (!Ctor) {
      handlers.current.onError("failed");
      return;
    }
    rec.current?.abort();
    const r = new Ctor();
    r.lang = SPEECH_LOCALE[lang];
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;

    let finalText = "";
    let errored = false;
    const armSilence = () => {
      clearTimer();
      timer.current = setTimeout(() => {
        if (!finalText) {
          errored = true;
          handlers.current.onError("noSpeech");
        }
        r.abort();
      }, SILENCE_MS);
    };

    r.onresult = (e) => {
      armSilence();
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else partial += res[0].transcript;
      }
      setInterim((finalText + " " + partial).trim());
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      errored = true;
      handlers.current.onError(mapError(e.error));
    };
    r.onend = () => {
      clearTimer();
      setListening(false);
      setInterim("");
      if (rec.current === r) rec.current = null;
      const text = finalText.trim();
      if (text) handlers.current.onFinal(text);
      else if (!errored) handlers.current.onError("noSpeech");
    };

    rec.current = r;
    setInterim("");
    setListening(true);
    armSilence();
    try {
      r.start();
    } catch {
      clearTimer();
      setListening(false);
      handlers.current.onError("failed");
    }
  }, [lang]);

  useEffect(() => () => {
    clearTimer();
    rec.current?.abort();
  }, []);

  return { start, stop, listening, interim };
}
