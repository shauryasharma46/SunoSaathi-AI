import { useLang } from "../i18n";
import type { Strings } from "../i18n/types";
import type { Contact } from "../engine";
import type { QuickOpen } from "../assistant/planner";
import type { Reminder } from "../state/reminders";

export type Tone = "ok" | "info" | "warn";

export interface CardLink {
  url: string;
  label: string;
  /** What to show once the user has tapped the link (the honest "opened" line). */
  status?: string;
  /** True when the browser blocked the automatic open and this link is the only way. */
  required?: boolean;
}

export type Card =
  | { kind: "ask"; question: string; options?: Contact[]; quick?: QuickOpen }
  | { kind: "waiting" }
  | {
      kind: "result";
      tone: Tone;
      text: string;
      link?: CardLink;
      examples?: string[];
      showReminders?: boolean;
      saveOffer?: { name: string; phone: string };
      popupHelp?: boolean;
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
  reminders: Reminder[];
  host: string;
  onPickContact: (c: Contact) => void;
  onExample: (text: string) => void;
  onQuick: (q: QuickOpen) => void;
  onSave: (yes: boolean) => void;
  onRemoveReminder: (id: string) => void;
  onLinkOpened: (link: CardLink) => void;
  onDismissPopupHelp: () => void;
  formatWhen: (iso: string) => string;
}

export function cardText(card: Card, t: Strings): string {
  if (card.kind === "ask") return card.question;
  if (card.kind === "waiting") return t.panel.waitingConfirm;
  return card.text;
}

/**
 * Command-and-action view: what you said, what I understood, and one action
 * card. The card text is an aria-live region (and the caption of everything spoken).
 */
export function CommandPanel(p: Props) {
  const { t } = useLang();
  const { entry } = p;
  const card = entry?.card;
  const toneRing = card?.kind === "result" ? { ok: "ring-ok", info: "ring-line", warn: "ring-warn" }[card.tone] : "ring-brand";

  if (!entry) return <p className="rounded-2xl bg-surface p-4 text-center text-lg text-muted ring-1 ring-line">{t.panel.idleHint}</p>;

  return (
    <section aria-label={t.panel.understood} className="flex flex-col gap-2">
      <dl className="grid grid-cols-1 gap-2 text-lg">
        {(entry.said || entry.pressed) && (
          <div className="rounded-2xl bg-surface px-4 py-2.5 ring-1 ring-line">
            <dt className="text-sm font-semibold uppercase tracking-wide text-muted">{entry.said ? t.panel.youSaid : t.panel.youPressed}</dt>
            <dd className="break-words" data-testid="you-said">
              {entry.said ? `“${entry.said}”` : entry.pressed}
            </dd>
          </div>
        )}
        <div className="rounded-2xl bg-surface px-4 py-2.5 ring-1 ring-line">
          <dt className="text-sm font-semibold uppercase tracking-wide text-muted">{t.panel.understood}</dt>
          <dd className="text-xl font-bold" data-testid="understood">
            {entry.understood}
          </dd>
        </div>
      </dl>

      <div className={`flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-2 ${toneRing}`} data-testid="action-card">
        <p tabIndex={-1} className="text-xl font-semibold outline-none focus-visible:outline-4" data-testid="action-text">
          {card && cardText(card, t)}
        </p>

        {card?.kind === "ask" && card.options && (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {card.options.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => p.onPickContact(c)} className="min-h-[4rem] w-full rounded-2xl bg-bg px-3 text-xl font-bold ring-2 ring-brand">
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        {card?.kind === "ask" && card.quick && (
          <button type="button" onClick={() => p.onQuick(card.quick!)} className="min-h-[3.5rem] rounded-2xl bg-bg px-4 text-lg font-semibold ring-2 ring-brand">
            {card.quick.label}
          </button>
        )}

        {card?.kind === "result" && card.link && (
          <a
            href={card.link.url}
            target={/^https?:/i.test(card.link.url) ? "_blank" : undefined}
            rel="noopener noreferrer"
            onClick={() => p.onLinkOpened(card.link!)}
            data-testid="open-link"
            className={`flex items-center justify-center rounded-2xl px-4 text-center font-bold ${
              card.link.required ? "min-h-[5rem] bg-brand text-2xl text-brand-ink shadow-lg" : "min-h-[3.25rem] bg-bg text-lg ring-2 ring-brand"
            }`}
          >
            {card.link.label}
          </a>
        )}

        {card?.kind === "result" && card.popupHelp && (
          <div className="flex flex-col gap-2 rounded-xl bg-warn/10 p-3 ring-1 ring-warn/50" data-testid="popup-help">
            <p className="font-bold">{t.popup.title}</p>
            <p>{t.popup.body(p.host)}</p>
            <button type="button" onClick={p.onDismissPopupHelp} className="min-h-[3rem] self-start rounded-xl bg-surface px-4 font-semibold ring-1 ring-line">
              {t.popup.ok}
            </button>
          </div>
        )}

        {card?.kind === "result" && card.examples && (
          <ul className="flex flex-col gap-2">
            {card.examples.map((ex) => (
              <li key={ex}>
                <button type="button" onClick={() => p.onExample(ex)} className="min-h-[3.5rem] w-full rounded-2xl bg-bg px-4 text-left text-lg font-semibold ring-2 ring-brand/40">
                  “{ex}”
                </button>
              </li>
            ))}
          </ul>
        )}

        {card?.kind === "result" && card.showReminders && (
          <ul className="flex flex-col gap-2" aria-label={t.reminders.title}>
            {p.reminders.length === 0 && <li className="text-muted">{t.reminders.none}</li>}
            {p.reminders.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-bg px-3 py-2">
                <span>
                  <span className="font-semibold">{p.formatWhen(r.time)}</span> — {r.text}
                </span>
                <button type="button" onClick={() => p.onRemoveReminder(r.id)} className="min-h-[3rem] shrink-0 rounded-xl px-3 font-semibold ring-1 ring-line">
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
              <button type="button" onClick={() => p.onSave(true)} className="min-h-[3.5rem] rounded-2xl bg-ok text-lg font-bold text-ok-ink">
                {t.result.saveYes}
              </button>
              <button type="button" onClick={() => p.onSave(false)} className="min-h-[3.5rem] rounded-2xl bg-bg text-lg font-bold ring-2 ring-line">
                {t.result.saveNo}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
