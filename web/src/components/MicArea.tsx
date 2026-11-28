import { useLang } from "../i18n";
import type { LoopState } from "../speech/voiceLoop";
import { Icon } from "./Icon";

export type Activity = LoopState | "waiting";

interface Props {
  available: boolean;
  state: LoopState;
  activity: Activity;
  interim: string;
  onStart: () => void;
  onStop: () => void;
  onTalkNow: () => void;
}

const ORB: Record<Activity, string> = {
  off: "bg-brand text-brand-ink ring-brand/15",
  wake: "bg-brand text-brand-ink ring-ok/40",
  listening: "bg-red-600 text-white ring-red-600/30 orb-pulse",
  speaking: "bg-brand text-brand-ink ring-brand/40 orb-pulse",
  waiting: "bg-warn text-black ring-warn/40",
};

/**
 * The big status orb. Off: tap to start listening (Chrome needs one tap for
 * the mic). Waiting for the wake word: tap to speak without it. The state is
 * always written in words, never colour alone.
 */
export function MicArea({ available, state, activity, interim, onStart, onStop, onTalkNow }: Props) {
  const { t } = useLang();
  const on = state !== "off";
  const label = !on ? t.voice.start : state === "wake" ? t.voice.talkNow : t.voice.state[activity];
  return (
    <section className="flex flex-col items-center gap-3 py-2" aria-label={t.voice.start}>
      <button
        type="button"
        onClick={on ? onTalkNow : onStart}
        disabled={!available || state === "listening" || state === "speaking"}
        aria-describedby={available ? "tab-only" : "mic-unavailable"}
        className={`flex h-44 w-44 flex-col items-center justify-center gap-1 rounded-full text-center text-lg font-bold leading-tight shadow-xl ring-[12px] transition-colors disabled:cursor-default ${ORB[activity]} ${
          available ? "" : "opacity-50"
        }`}
      >
        <Icon name="mic" className="h-14 w-14" />
        <span className="px-4">{label}</span>
      </button>

      <p className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-base font-semibold ring-1 ring-line" data-testid="activity" role="status">
        <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${on ? "bg-red-600" : "bg-muted"}`} />
        {t.voice.state[activity]}
      </p>

      {state === "listening" && (
        <p className="min-h-[2rem] text-center text-2xl font-semibold" aria-live="polite" data-testid="interim">
          {interim || "…"}
        </p>
      )}
      <p className="text-center text-lg">{on ? t.voice.wakeHint : t.tagline}</p>
      {on && (
        <button type="button" onClick={onStop} className="min-h-[3.25rem] rounded-full bg-red-700 px-6 text-lg font-bold text-white">
          {t.voice.stop}
        </button>
      )}
      {available ? (
        <p id="tab-only" className="max-w-sm text-center text-sm text-muted">
          {t.voice.tabOnly}
        </p>
      ) : (
        <p id="mic-unavailable" className="text-center text-base text-muted">
          {t.mic.unavailable}
        </p>
      )}
    </section>
  );
}
