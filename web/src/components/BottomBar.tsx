import { useLang } from "../i18n";
import { Icon, type IconName } from "./Icon";

export type BarKey = "call" | "whatsapp" | "youtube" | "home";

const ITEMS: { key: BarKey; icon: IconName }[] = [
  { key: "call", icon: "call" },
  { key: "whatsapp", icon: "whatsapp" },
  { key: "youtube", icon: "youtube" },
  { key: "home", icon: "home" },
];

/** Always-visible bar with the four most used actions; large targets, labelled. */
export function BottomBar({ onPress }: { onPress: (key: BarKey, label: string) => void }) {
  const { t } = useLang();
  return (
    <nav aria-label={t.bar.label} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {ITEMS.map(({ key, icon }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onPress(key, t.bar[key])}
              className="flex min-h-[4.5rem] w-full flex-col items-center justify-center gap-1 text-sm font-semibold text-ink"
            >
              <span className="text-brand">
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
