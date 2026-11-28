import { useEffect, useRef } from "react";
import { useLang } from "../i18n";
import type { Contact } from "../engine";

export interface Turn {
  id: number;
  role: "user" | "saathi";
  text: string;
  examples?: string[];
  options?: Contact[];
}

interface Props {
  turns: Turn[];
  onExample: (text: string) => void;
  onPickContact: (contact: Contact) => void;
}

/**
 * Text record of everything said, in both directions. role="log" makes screen
 * readers announce each new turn; it is also the captions surface later.
 */
export function Conversation({ turns, onExample, onPickContact }: Props) {
  const { t } = useLang();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [turns.length]);

  return (
    <section aria-labelledby="conversation-heading" className="flex flex-col gap-3">
      <h2 id="conversation-heading" className="sr-only">
        {t.conversation.title}
      </h2>
      <div role="log" aria-live="polite" aria-relevant="additions" className="flex flex-col gap-3" data-testid="conversation">
        {turns.length === 0 && <p className="rounded-2xl bg-surface p-4 text-lg text-muted ring-1 ring-line">{t.conversation.empty}</p>}
        {turns.map((turn) => (
          <div key={turn.id} className={`flex flex-col gap-2 ${turn.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-3 text-lg ${
                turn.role === "user" ? "bg-brand text-brand-ink" : "bg-surface text-ink ring-1 ring-line"
              }`}
            >
              <span className="sr-only">{turn.role === "user" ? t.conversation.you : t.conversation.saathi}: </span>
              {turn.text}
            </div>
            {turn.examples && (
              <ul className="flex w-full flex-col gap-2">
                {turn.examples.map((ex) => (
                  <li key={ex}>
                    <button
                      type="button"
                      onClick={() => onExample(ex)}
                      className="min-h-[3.5rem] w-full rounded-2xl bg-bg px-4 text-left text-lg font-semibold ring-2 ring-brand/40"
                    >
                      “{ex}”
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {turn.options && (
              <ul className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
                {turn.options.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onPickContact(c)}
                      className="min-h-[4.5rem] w-full rounded-2xl bg-surface px-4 text-xl font-bold ring-2 ring-brand"
                    >
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </section>
  );
}
