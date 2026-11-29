import { useEffect, useRef, type KeyboardEvent } from "react";
import { useLang } from "../i18n";
import { Icon } from "./Icon";
import { useRestoreFocus } from "./useRestoreFocus";

export interface ConfirmDialogProps {
  title: string;
  body: string;
  details: [string, string][];
  badge: string;
  onYes: () => void;
  onNo: () => void;
  /** Start listening for a spoken Haan/Nahi; omitted when recognition is unavailable. */
  onVoice?: () => void;
  listening?: boolean;
  heard?: string;
}

/**
 * Full-screen confirmation. Nothing sensitive runs without passing through here.
 * Huge Haan/Nahi targets; voice; Y/N/Esc on the keyboard; focus starts on Haan
 * and stays inside the dialog.
 */
export function ConfirmDialog({ title, body, details, badge, onYes, onNo, onVoice, listening, heard }: ConfirmDialogProps) {
  const { t } = useLang();
  const yesRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useRestoreFocus();

  useEffect(() => {
    yesRef.current?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = e.key.toLowerCase();
    if (key === "y" || key === "h") {
      e.preventDefault();
      onYes();
    } else if (key === "n" || key === "escape") {
      e.preventDefault();
      // Esc here means "Nahi", not "stop listening".
      e.stopPropagation();
      onNo();
    } else if (key === "tab") {
      const focusables = Array.from(boxRef.current?.querySelectorAll<HTMLElement>("button") ?? []);
      if (!focusables.length) return;
      const i = focusables.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      focusables[(i + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
    }
  };

  return (
    <div
      ref={boxRef}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-bg"
    >
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 py-6">
        <span className="self-start rounded-full bg-surface px-3 py-1 text-sm font-semibold ring-1 ring-line">{badge}</span>
        <h2 id="confirm-title" className="text-4xl font-bold leading-tight">
          {title}
        </h2>
        <p id="confirm-body" className="text-xl">
          {body}
        </p>
        {details.length > 0 && (
          <dl className="flex flex-col gap-2 rounded-2xl bg-surface p-4 text-lg ring-1 ring-line">
            {details.map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-base text-muted">{k}</dt>
                <dd className="break-words font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {onVoice && (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onVoice}
              className={`flex min-h-[3.5rem] items-center gap-2 rounded-full px-5 text-lg font-semibold ring-2 ring-brand ${listening ? "bg-brand text-brand-ink" : "bg-surface"}`}
              aria-pressed={listening}
            >
              <Icon name="mic" className="h-6 w-6" />
              {listening ? t.voice.state.listening : t.mic.answerByVoice}
            </button>
            {heard && (
              <p className="text-lg" aria-live="polite">
                {t.mic.heard}: “{heard}”
              </p>
            )}
          </div>
        )}
        <div className="mt-auto grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button ref={yesRef} type="button" onClick={onYes} className="min-h-[6rem] rounded-3xl bg-ok text-3xl font-bold text-ok-ink shadow-md">
            {t.confirm.yes}
          </button>
          <button type="button" onClick={onNo} className="min-h-[6rem] rounded-3xl bg-surface text-3xl font-bold text-ink ring-4 ring-line">
            {t.confirm.no}
          </button>
        </div>
        <p className="text-center text-base text-muted">{t.confirm.keysHint}</p>
      </div>
    </div>
  );
}
