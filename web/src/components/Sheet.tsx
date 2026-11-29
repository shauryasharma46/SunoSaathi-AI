import { useEffect, useRef, type ReactNode } from "react";
import { useRestoreFocus } from "./useRestoreFocus";

/** Full-screen panel for history and settings: focus moves in, Esc closes. */
export function Sheet({ title, closeLabel, onClose, children, testId }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode; testId?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useRestoreFocus();
  useEffect(() => heading.current?.focus(), []);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      data-testid={testId}
      className="fixed inset-0 z-50 overflow-y-auto bg-bg"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sheet-title" ref={heading} tabIndex={-1} className="min-w-0 break-words text-3xl font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="min-h-[3.5rem] rounded-2xl px-5 text-lg font-semibold ring-2 ring-line">
            {closeLabel}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
