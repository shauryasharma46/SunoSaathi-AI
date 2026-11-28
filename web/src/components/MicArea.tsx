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

const DOT: Record<Activity, string> = {
  off: "bg-muted",
  wake: "bg-ok",
  listening: "bg-red-600 animate-pulse",
  speaking: "bg-brand animate-pulse",
  waiting: "bg-warn",
};

/**
 * One press of "Sunna shuru karo" (Chrome needs a click before the mic can open),
 * then hands-free: "SunoSaathi" starts a conversation. A text status chip shows
 * every state, and live captions show what was heard during a session.
 */
export function MicArea({ available, state, activity, interim, onStart, onStop, onTalkNow }: Props) {
  const { t } = useLang();
  const on = state !== "off";
  return (
    <section className="flex flex-col items-center gap-3" aria-label={t.voice.start}>
      {!on ? (
        <button
          type="button"
          onClick={onStart}
          disabled={!available}
          aria-describedby={available ? "tab-only" : "mic-unavailable"}
          className="flex min-h-[8rem] w-full max-w-sm flex-col items-center justify-center gap-2 rounded-3xl bg-brand text-2xl font-bold text-brand-ink shadow-lg ring-8 ring-brand/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Icon name="mic" className="h-12 w-12" />
          {t.voice.start}
        </button>
      ) : (
        <div className="grid w-full max-w-sm grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onTalkNow}
            disabled={state === "listening" || state === "speaking"}
            className="flex min-h-[7rem] flex-col items-center justify-center gap-1 rounded-3xl bg-brand text-xl font-bold text-brand-ink shadow-md disabled:opacity-60"
          >
            <Icon name="mic" className="h-10 w-10" />
            {t.voice.talkNow}
          </button>
          <button type="button" onClick={onStop} className="flex min-h-[7rem] flex-col items-center justify-center gap-1 rounded-3xl bg-red-700 text-xl font-bold text-white shadow-md">
            <Icon name="stop" className="h-10 w-10" />
            {t.voice.stop}
          </button>
        </div>
      )}

      <p className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-base font-semibold ring-1 ring-line" data-testid="activity" role="status">
        <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${DOT[activity]}`} />
        {t.voice.state[activity]}
      </p>

      {state === "wake" && <p className="text-center text-lg">{t.voice.wakeHint}</p>}
      {state === "listening" && (
        <p className="min-h-[2rem] text-center text-2xl font-semibold" aria-live="polite" data-testid="interim">
          {interim || "…"}
        </p>
      )}
      {available ? (
        <p id="tab-only" className="text-center text-sm text-muted">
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
