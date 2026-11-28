import { useEffect, useRef, type KeyboardEvent } from "react";
import { useLang } from "../i18n";

export interface ConfirmDialogProps {
  title: string;
  body: string;
  detail?: string;
  detailLabel?: string;
  badge: string;
  onYes: () => void;
  onNo: () => void;
}

/**
 * Full-screen confirmation. Nothing sensitive runs without passing through here.
 * Huge Haan/Nahi targets; Y/N/Esc on the keyboard; focus starts on Haan and is
 * trapped between the two buttons.
 */
export function ConfirmDialog({ title, body, detail, detailLabel, badge, onYes, onNo }: ConfirmDialogProps) {
  const { t } = useLang();
  const yesRef = useRef<HTMLButtonElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);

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
      onNo();
    } else if (key === "tab") {
      e.preventDefault();
      (document.activeElement === yesRef.current ? noRef : yesRef).current?.focus();
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex flex-col bg-bg"
    >
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
        <span className="self-start rounded-full bg-surface px-3 py-1 text-sm font-semibold ring-1 ring-line">{badge}</span>
        <h2 id="confirm-title" className="text-4xl font-bold leading-tight">
          {title}
        </h2>
        <p id="confirm-body" className="text-xl">
          {body}
        </p>
        {detail && (
          <p className="text-lg text-muted">
            {detailLabel}: <span className="font-semibold tabular-nums text-ink">{detail}</span>
          </p>
        )}
        <div className="mt-auto grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            ref={yesRef}
            type="button"
            onClick={onYes}
            className="min-h-[6rem] rounded-3xl bg-ok text-3xl font-bold text-white shadow-md"
          >
            {t.confirm.yes}
          </button>
          <button
            ref={noRef}
            type="button"
            onClick={onNo}
            className="min-h-[6rem] rounded-3xl bg-surface text-3xl font-bold text-ink ring-4 ring-line"
          >
            {t.confirm.no}
          </button>
        </div>
        <p className="text-center text-base text-muted">{t.confirm.keysHint}</p>
      </div>
    </div>
  );
}
