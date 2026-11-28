import { useLang } from "../i18n";
import { cardText, type Entry } from "./CommandPanel";
import { Sheet } from "./Sheet";

/** Earlier commands, newest first. Kept out of the main screen to reduce clutter. */
export function HistorySheet({ history, onClose }: { history: Entry[]; onClose: () => void }) {
  const { t } = useLang();
  return (
    <Sheet title={t.menu.history(history.length)} closeLabel={t.menu.close} onClose={onClose} testId="history">
      {history.length === 0 ? (
        <p className="text-lg text-muted">{t.menu.noHistory}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {[...history].reverse().map((h) => (
            <li key={h.id} className="rounded-2xl bg-surface p-3 ring-1 ring-line">
              <p className="text-muted">{h.said ? `“${h.said}”` : h.pressed}</p>
              <p className="font-semibold">{h.understood}</p>
              <p>{cardText(h.card, t)}</p>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
