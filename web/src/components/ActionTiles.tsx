import { useLang } from "../i18n";
import type { Starter } from "../assistant/planner";
import { Icon, type IconName } from "./Icon";

export type Shortcut = "instagram" | "reels" | "shorts" | "status";

const TILES: { key: Starter; icon: IconName; danger?: boolean }[] = [
  { key: "call", icon: "call" },
  { key: "whatsapp", icon: "whatsapp" },
  { key: "youtube", icon: "youtube" },
  { key: "google", icon: "google" },
  { key: "maps", icon: "maps" },
  { key: "reminder", icon: "reminder" },
  { key: "emergency", icon: "emergency", danger: true },
  { key: "sms", icon: "sms" },
];

const SHORTCUTS: { key: Shortcut; icon: IconName }[] = [
  { key: "instagram", icon: "instagram" },
  { key: "reels", icon: "reels" },
  { key: "shorts", icon: "shorts" },
  { key: "status", icon: "status" },
];

interface Props {
  onStart: (key: Starter, label: string) => void;
  onShortcut: (key: Shortcut, label: string) => void;
}

/** Eight big labelled tiles plus four one-tap shortcuts. Each mirrors a spoken command. */
export function ActionTiles({ onStart, onShortcut }: Props) {
  const { t } = useLang();
  return (
    <section aria-labelledby="tiles-heading" className="flex flex-col gap-3">
      <h2 id="tiles-heading" className="text-xl font-bold">
        {t.tiles.title}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {TILES.map(({ key, icon, danger }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onStart(key, t.tiles[key])}
              className={`flex min-h-[6.5rem] w-full flex-col items-start justify-between gap-2 rounded-2xl p-4 text-left ring-1 hover:ring-2 ${
                danger ? "bg-red-700 text-white ring-red-800 hover:ring-red-900" : "bg-surface ring-line hover:ring-brand"
              }`}
            >
              <span className={danger ? "text-white" : "text-brand"}>
                <Icon name={icon} className="h-8 w-8" />
              </span>
              <span className="text-lg font-bold leading-tight">{t.tiles[key]}</span>
            </button>
          </li>
        ))}
      </ul>

      <h3 className="pt-1 text-lg font-semibold">{t.tiles.shortcuts}</h3>
      <ul className="grid grid-cols-4 gap-2">
        {SHORTCUTS.map(({ key, icon }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onShortcut(key, t.tiles[key])}
              className="flex min-h-[5rem] w-full flex-col items-center justify-center gap-1 rounded-2xl bg-surface p-2 text-center text-sm font-semibold ring-1 ring-line hover:ring-2 hover:ring-brand"
            >
              <span className="text-brand">
                <Icon name={icon} className="h-7 w-7" />
              </span>
              <span className="leading-tight">{t.tiles[key]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
