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
  /** Captions-only mode: bigger live transcript and status. */
  captions?: boolean;
  /** Hands-free mode: show the keyboard shortcuts. */
  keysHint?: boolean;
  /** The words being spoken right now, shown so audio glitches never hide the reply. */
  spoken?: string | null;
}

const CHIP: Record<Activity, string> = {
  off: "bg-surface text-ink ring-line",
  wake: "bg-ok/15 text-ink ring-ok",
  listening: "bg-red-600 text-white ring-red-700",
  speaking: "bg-brand text-brand-ink ring-brand",
  waiting: "bg-warn text-black ring-warn",
};
const CHIP_ICON: Record<Activity, "mic" | "stop" | "speaker" | "reminder"> = {
  off: "stop",
  wake: "mic",
  listening: "mic",
  speaking: "speaker",
  waiting: "reminder",
};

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
export function MicArea({ available, state, activity, interim, onStart, onStop, onTalkNow, captions = false, keysHint = false, spoken = null }: Props) {
  const { t } = useLang();
  const on = state !== "off";
  const busy = state === "listening" || state === "speaking";
  const label = !on ? t.voice.start : state === "wake" ? t.voice.talkNow : t.voice.state[activity];
  return (
    <section className="flex flex-col items-center gap-3 py-2" aria-label={t.voice.start}>
      <button
        type="button"
        onClick={busy ? undefined : on ? onTalkNow : onStart}
        // Unavailable: truly disabled. Busy (listening/speaking): aria-disabled, so keyboard focus stays on the button.
        disabled={!available}
        aria-disabled={busy || undefined}
        aria-describedby={available ? "tab-only" : "mic-unavailable"}
        className={`flex aspect-square w-[min(11rem,64vw)] flex-col items-center justify-center gap-1 rounded-full text-center text-lg font-bold leading-tight shadow-xl ring-[12px] transition-colors disabled:cursor-default aria-disabled:cursor-default ${ORB[activity]} ${
          available ? "" : "opacity-50"
        }`}
      >
        <Icon name="mic" className="h-[28%] w-[28%] shrink-0" />
        <span className="break-words px-4">{label}</span>
      </button>

      {/* Every state as icon + colour + words: never colour or sound alone. */}
      <p
        className={`flex items-center gap-2 rounded-full px-4 py-1.5 font-semibold ring-2 ${CHIP[activity]} ${captions ? "text-xl" : "text-base"}`}
        data-testid="activity"
        data-state={activity}
      >
        <Icon name={CHIP_ICON[activity]} className={captions ? "h-7 w-7" : "h-5 w-5"} />
        {t.voice.state[activity]}
      </p>

      {captions && (
        <p className="rounded-xl bg-surface px-3 py-2 text-center text-base ring-1 ring-line" data-testid="captions-banner">
          CC · {t.modes.captionsBanner}
        </p>
      )}

      {state === "listening" && (
        <p
          className={`w-full text-center font-semibold ${captions ? "min-h-[4rem] rounded-2xl bg-black p-4 text-3xl text-white" : "min-h-[2rem] text-2xl"}`}
          aria-live="polite"
          data-testid="interim"
        >
          {interim || "…"}
        </p>
      )}
      {/* Visible caption of the speech (not a live region: the announcer already reads replies). */}
      {spoken && (
        <p
          className={`w-full rounded-2xl bg-surface p-3 text-center font-semibold ring-2 ring-brand ${captions ? "text-2xl" : "text-xl"}`}
          data-testid="spoken-caption"
        >
          <span className="block text-sm font-bold uppercase tracking-wide text-muted">🔊 {t.settings.spokenNow}</span>
          {spoken}
        </p>
      )}
      {keysHint && (
        <p className="rounded-xl bg-surface px-3 py-2 text-center text-base font-semibold ring-1 ring-line" data-testid="keys-hint">
          ⌨ {t.modes.keysHint}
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
