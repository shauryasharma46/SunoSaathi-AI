import type { ReactNode } from "react";
import { useLang } from "../i18n";
import type { Strings } from "../i18n/types";

export type ActionKey = keyof Strings["actions"];

const ICONS: Record<ActionKey, ReactNode> = {
  call: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  whatsapp: <path d="M21 12a9 9 0 0 1-13.2 8L3 21l1.1-4.6A9 9 0 1 1 21 12Z" />,
  reminder: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3" />
    </>
  ),
  time: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
};

const ORDER: ActionKey[] = ["call", "whatsapp", "reminder", "time", "youtube", "search"];

interface Props {
  enabled: ReadonlySet<ActionKey>;
  onAction: (key: ActionKey) => void;
}

/** Six large quick actions. Ones whose slice is not built yet are disabled and say so. */
export function QuickActions({ enabled, onAction }: Props) {
  const { t } = useLang();
  return (
    <section aria-labelledby="quick-actions-heading" className="flex flex-col gap-3">
      <h2 id="quick-actions-heading" className="text-xl font-bold">
        {t.quickActions}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ORDER.map((key) => {
          const on = enabled.has(key);
          return (
            <li key={key}>
              <button
                type="button"
                disabled={!on}
                onClick={() => onAction(key)}
                className="flex min-h-[7rem] w-full flex-col items-start justify-between gap-2 rounded-2xl bg-surface p-4 text-left ring-1 ring-line enabled:hover:ring-2 enabled:hover:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-8 w-8 text-brand"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {ICONS[key]}
                </svg>
                <span className="text-lg font-semibold leading-tight">{t.actions[key]}</span>
                {!on && <span className="text-sm text-muted">{t.comingNext}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
