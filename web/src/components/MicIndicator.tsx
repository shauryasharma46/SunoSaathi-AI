import { useRef } from "react";
import { useLang } from "../i18n";
import { useMeasuredHeight } from "./useMeasuredHeight";
import type { Activity } from "./MicArea";

/** Always visible while the mic is open, with a one-tap stop. Esc also stops. */
export function MicIndicator({ activity, onStop }: { activity: Activity; onStop: () => void }) {
  const { t } = useLang();
  const bar = useRef<HTMLDivElement>(null);
  useMeasuredHeight(bar, "--top-h");
  return (
    <div ref={bar} className="fixed inset-x-0 top-0 z-40 border-b border-red-800 bg-red-700 text-white" data-testid="mic-indicator">
      <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
        <p className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true" className="inline-block h-3 w-3 animate-pulse rounded-full bg-white" />
          {t.voice.indicator} · {t.voice.state[activity]}
        </p>
        <button type="button" onClick={onStop} className="min-h-[3rem] rounded-xl bg-white px-4 font-bold text-red-800" title={t.voice.escHint}>
          {t.voice.stop} (Esc)
        </button>
      </div>
    </div>
  );
}
