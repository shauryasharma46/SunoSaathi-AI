import { useLang } from "../i18n";
import type { Contact } from "../engine";
import type { QuickOpen } from "../assistant/planner";
import type { Reminder } from "../state/reminders";

export type Tone = "ok" | "info" | "warn";

export type Card =
  | { kind: "ask"; question: string; options?: Contact[]; quick?: QuickOpen }
  | { kind: "waiting" }
  | {
      kind: "result";
      tone: Tone;
      text: string;
      link?: { url: string; label: string };
      examples?: string[];
      showReminders?: boolean;
      saveOffer?: { name: string; phone: string };
    };

export interface Entry {
  id: number;
  said: string | null;
  pressed: string | null;
  understood: string;
  card: Card;
}

interface Props {
  entry: Entry | null;
  history: Entry[];
  /** Live list, so removing one updates the card immediately. */
  reminders: Reminder[];
  onPickContact: (c: Contact) => void;
  onExample: (text: string) => void;
  onQuick: (q: QuickOpen) => void;
  onSave: (yes: boolean) => void;
  onRemoveReminder: (id: string) => void;
  formatWhen: (iso: string) => string;
}

function cardText(card: Card, t: ReturnType<typeof useLang>["t"]): string {
  if (card.kind === "ask") return card.question;
  if (card.kind === "waiting") return t.panel.waitingConfirm;
  return card.text;
}

/**
 * Command-and-action view: what you said, what I understood, and one action
 * card. The card is an aria-live region so every state change is announced,
 * and it is the visible caption of everything spoken.
 */
export function CommandPanel({ entry, history, reminders, onPickContact, onExample, onQuick, onSave, onRemoveReminder, formatWhen }: Props) {
  const { t } = useLang();
  const card = entry?.card;
  const toneRing = card?.kind === "result" ? { ok: "ring-ok", info: "ring-line", warn: "ring-warn" }[card.tone] : "ring-brand";

  return (
    <section aria-label={t.panel.understood} className="flex flex-col gap-3">
      {entry ? (
        <>
          <dl className="grid grid-cols-1 gap-2 text-lg">
            {(entry.said || entry.pressed) && (
              <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-line">
                <dt className="text-sm font-semibold uppercase tracking-wide text-muted">{entry.said ? t.panel.youSaid : t.panel.youPressed}</dt>
                <dd className="break-words" data-testid="you-said">
                  {entry.said ? `“${entry.said}”` : entry.pressed}
                </dd>
              </div>
            )}
            <div className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-line">
              <dt className="text-sm font-semibold uppercase tracking-wide text-muted">{t.panel.understood}</dt>
              <dd className="text-xl font-bold" data-testid="understood">
                {entry.understood}
              </dd>
            </div>
          </dl>

          <div className={`flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-2 ${toneRing}`} data-testid="action-card">
            <p role="status" aria-live="polite" className="text-xl font-semibold" data-testid="action-text">
              {card && cardText(card, t)}
            </p>

            {card?.kind === "ask" && card.options && (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {card.options.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => onPickContact(c)} className="min-h-[4rem] w-full rounded-2xl bg-bg px-3 text-xl font-bold ring-2 ring-brand">
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {card?.kind === "ask" && card.quick && (
              <button type="button" onClick={() => onQuick(card.quick!)} className="min-h-[3.5rem] rounded-2xl bg-bg px-4 text-lg font-semibold ring-2 ring-brand">
                {card.quick.label}
              </button>
            )}

            {card?.kind === "result" && card.link && (
              <a
                href={card.link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[3.5rem] items-center justify-center rounded-2xl bg-brand px-4 text-lg font-semibold text-brand-ink"
              >
                {card.link.label}
              </a>
            )}

            {card?.kind === "result" && card.examples && (
              <ul className="flex flex-col gap-2">
                {card.examples.map((ex) => (
                  <li key={ex}>
                    <button type="button" onClick={() => onExample(ex)} className="min-h-[3.5rem] w-full rounded-2xl bg-bg px-4 text-left text-lg font-semibold ring-2 ring-brand/40">
                      “{ex}”
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {card?.kind === "result" && card.showReminders && (
              <ul className="flex flex-col gap-2" aria-label={t.reminders.title}>
                {reminders.length === 0 && <li className="text-muted">{t.reminders.none}</li>}
                {reminders.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2">
                    <span>
                      <span className="font-semibold">{formatWhen(r.time)}</span> — {r.text}
                    </span>
                    <button type="button" onClick={() => onRemoveReminder(r.id)} className="min-h-[3rem] shrink-0 rounded-xl px-3 font-semibold ring-1 ring-line">
                      {t.reminders.remove}
                    </button>
                  </li>
                ))}
                <li className="text-sm text-muted">{t.reminders.openOnly}</li>
              </ul>
            )}

            {card?.kind === "result" && card.saveOffer && (
              <div className="flex flex-col gap-2 border-t border-line pt-3">
                <p className="text-lg">{t.result.saveOffer(card.saveOffer.name)}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => onSave(true)} className="min-h-[3.5rem] rounded-2xl bg-ok text-lg font-bold text-white">
                    {t.result.saveYes}
                  </button>
                  <button type="button" onClick={() => onSave(false)} className="min-h-[3.5rem] rounded-2xl bg-bg text-lg font-bold ring-2 ring-line">
                    {t.result.saveNo}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="rounded-2xl bg-surface p-4 text-lg text-muted ring-1 ring-line">{t.panel.idleHint}</p>
      )}

      {history.length > 0 && (
        <details className="rounded-2xl bg-surface px-4 py-2 ring-1 ring-line">
          <summary className="min-h-[3rem] cursor-pointer py-2 text-lg font-semibold">{t.panel.history(history.length)}</summary>
          <ol className="flex flex-col gap-2 pb-2" data-testid="history">
            {[...history].reverse().map((h) => (
              <li key={h.id} className="border-t border-line pt-2">
                <p className="text-muted">{h.said ? `“${h.said}”` : h.pressed}</p>
                <p className="font-semibold">{h.understood}</p>
                <p>{cardText(h.card, t)}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
