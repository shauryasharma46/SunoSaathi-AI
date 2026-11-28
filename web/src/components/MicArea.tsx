import { useLang } from "../i18n";
import { Icon } from "./Icon";

export type Activity = "idle" | "listening" | "speaking" | "waiting" | "error";

interface Props {
  available: boolean;
  listening: boolean;
  interim: string;
  activity: Activity;
  onToggle: () => void;
}

const DOT: Record<Activity, string> = {
  idle: "bg-ok",
  listening: "bg-red-600 animate-pulse",
  speaking: "bg-brand animate-pulse",
  waiting: "bg-warn",
  error: "bg-red-700",
};

/** One big mic, a text status chip for every state (never colour or sound alone), and live captions of your speech. */
export function MicArea({ available, listening, interim, activity, onToggle }: Props) {
  const { t } = useLang();
  const label = listening ? t.mic.stop : t.mic.start;
  return (
    <section className="flex flex-col items-center gap-3" aria-label={t.mic.start}>
      <button
        type="button"
        onClick={onToggle}
        disabled={!available}
        aria-pressed={listening}
        aria-describedby={available ? undefined : "mic-unavailable"}
        className={`flex h-32 w-32 items-center justify-center rounded-full shadow-lg ring-8 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          listening ? "bg-red-600 text-white ring-red-600/25" : "bg-brand text-brand-ink ring-brand/15"
        }`}
      >
        <Icon name={listening ? "stop" : "mic"} className="h-14 w-14" />
        <span className="sr-only">{label}</span>
      </button>
      <p className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 text-base font-semibold ring-1 ring-line" data-testid="activity">
        <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${DOT[activity]}`} />
        {t.status[activity === "idle" ? "idle" : activity]}
      </p>
      {!available && (
        <p id="mic-unavailable" className="text-center text-base text-muted">
          {t.mic.unavailable}
        </p>
      )}
      {listening && (
        <p className="min-h-[2rem] text-center text-2xl font-semibold" aria-live="polite" data-testid="interim">
          {interim || "…"}
        </p>
      )}
    </section>
  );
}
