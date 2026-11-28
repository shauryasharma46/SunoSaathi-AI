import { useLang } from "../i18n";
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

/**
 * The daily tasks, always on screen: two rows of four so every target stays
 * large on a phone. Each button does the same as its spoken command.
 */
export function BottomBar({ onPress }: { onPress: (key: BarKey, label: string) => void }) {
  const { t } = useLang();
  return (
    <nav aria-label={t.bar.label} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-xl grid-cols-4 gap-1 p-1.5">
        {ITEMS.map(({ key, icon, danger }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onPress(key, t.bar[key])}
              className={`flex min-h-[4rem] w-full flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-bold ${
                danger ? "bg-red-700 text-white" : "text-ink hover:bg-bg"
              }`}
            >
              <span className={danger ? "text-white" : "text-brand"}>
                <Icon name={icon} className="h-7 w-7" />
              </span>
              {t.bar[key]}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
