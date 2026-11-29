import { useRef } from "react";
import { useLang } from "../i18n";
import { useMeasuredHeight } from "./useMeasuredHeight";
import { Icon, type IconName } from "./Icon";

export type BarKey = "call" | "whatsapp" | "youtube" | "shorts" | "reels" | "google" | "reminder" | "emergency";

const ITEMS: { key: BarKey; icon: IconName; danger?: boolean }[] = [
  { key: "call", icon: "call" },
  { key: "whatsapp", icon: "whatsapp" },
  { key: "youtube", icon: "youtube" },
  { key: "shorts", icon: "shorts" },
  { key: "reels", icon: "reels" },
  { key: "google", icon: "google" },
  { key: "reminder", icon: "reminder" },
  { key: "emergency", icon: "emergency", danger: true },
];

/** Simple mode keeps only the six most common tasks. */
export const SIMPLE_KEYS: BarKey[] = ["call", "whatsapp", "youtube", "google", "reminder", "emergency"];

export function barKeys(simple: boolean): BarKey[] {
  return simple ? SIMPLE_KEYS : ITEMS.map((i) => i.key);
}

interface Props {
  onPress: (key: BarKey, label: string) => void;
  simple?: boolean;
  /** Show the 1–8 keyboard shortcuts. */
  showKeys?: boolean;
}

/**
 * The daily tasks, always on screen. Two rows so every target stays large.
 * Each button also has a spoken description for screen readers.
 */
export function BottomBar({ onPress, simple = false, showKeys = false }: Props) {
  const { t } = useLang();
  const keys = barKeys(simple);
  const items = ITEMS.filter((i) => keys.includes(i.key));
  const nav = useRef<HTMLElement>(null);
  useMeasuredHeight(nav, "--bar-h");
  return (
    <nav ref={nav} aria-label={t.bar.label} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className={`mx-auto grid max-w-xl gap-1 px-1 py-1.5 ${simple ? "grid-cols-3" : "grid-cols-4"}`}>
        {items.map(({ key, icon, danger }, i) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onPress(key, t.bar[key])}
              aria-describedby={`bar-hint-${key}`}
              aria-keyshortcuts={showKeys ? String(i + 1) : undefined}
              className={`bar-btn relative flex w-full flex-col items-center justify-center gap-0.5 rounded-xl font-bold ${simple ? "min-h-[5rem] text-lg" : "min-h-[4rem] text-sm"} ${
                danger ? "bg-red-700 text-white" : "text-ink hover:bg-bg"
              }`}
            >
              {showKeys && (
                <span aria-hidden="true" className="absolute left-1.5 top-1 text-xs font-bold opacity-70">
                  {i + 1}
                </span>
              )}
              <span className={danger ? "text-white" : "text-brand"}>
                <Icon name={icon} className={simple ? "h-9 w-9" : "h-7 w-7"} />
              </span>
              <span className="bar-label max-w-full text-center leading-tight">{t.bar[key]}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="sr-only">
        {items.map(({ key }) => (
          <span key={key} id={`bar-hint-${key}`}>
            {t.barHints[key]}
          </span>
        ))}
      </div>
    </nav>
  );
}
