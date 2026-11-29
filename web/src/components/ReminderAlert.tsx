import { useEffect, useRef } from "react";
import { useLang } from "../i18n";
import type { Reminder } from "../state/reminders";
import { useRestoreFocus } from "./useRestoreFocus";

/**
 * Full-screen visual alert so a reminder never depends on sound. The pulse is
 * slow (1 per second, well under seizure thresholds) and is turned off for
 * people who ask for reduced motion.
 */
export function ReminderAlert({ reminder, onDismiss }: { reminder: Reminder; onDismiss: () => void }) {
  const { t } = useLang();
  const btn = useRef<HTMLButtonElement>(null);
  useRestoreFocus();
  useEffect(() => btn.current?.focus(), []);
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="alert-title" aria-describedby="alert-text" className="reminder-flash fixed inset-0 z-[60] flex flex-col items-center justify-center gap-8 p-6 text-center">
      <p id="alert-title" className="text-3xl font-bold uppercase tracking-wide">
        ⏰ {t.reminders.alertTitle}
      </p>
      <p id="alert-text" className="max-w-xl break-words text-5xl font-bold leading-tight">
        {reminder.text}
      </p>
      <button ref={btn} type="button" onClick={onDismiss} className="min-h-[5rem] w-full max-w-sm rounded-3xl bg-black text-3xl font-bold text-white ring-4 ring-white">
        {t.reminders.dismiss}
      </button>
    </div>
  );
}
