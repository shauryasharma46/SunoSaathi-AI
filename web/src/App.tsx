import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HTML_LANG, LangContext, STRINGS, isLang, type Lang } from "./i18n";
import { readJSON, writeJSON } from "./state/storage";
import { loadContacts } from "./state/contacts";
import { useCapabilities } from "./speech/useCapabilities";
import { findContact, parseCommand, type Contact } from "./engine";
import { decide, resolveContactAnswer, type Step } from "./assistant/respond";
import { telUrl } from "./actions/links";
import { opener } from "./actions/opener";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { CapabilityStatus } from "./components/CapabilityStatus";
import { QuickActions, type ActionKey } from "./components/QuickActions";
import { CommandBox } from "./components/CommandBox";
import { Conversation, type Turn } from "./components/Conversation";
import { ConfirmDialog } from "./components/ConfirmDialog";

const LANG_KEY = "lang";
const ENABLED_ACTIONS: ReadonlySet<ActionKey> = new Set<ActionKey>(["call", "time"]);

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => readJSON<Lang>(LANG_KEY, "hinglish", isLang));
  const t = STRINGS[lang];
  const caps = useCapabilities(lang);
  const [contacts] = useState<Contact[]>(() => loadContacts());

  const [turns, setTurns] = useState<Turn[]>([]);
  const [pendingContact, setPendingContact] = useState<Contact[] | null>(null);
  const [confirmCall, setConfirmCall] = useState<Contact | null>(null);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeJSON(LANG_KEY, next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  // While the confirmation is open, everything behind it is inert for mouse, keyboard and screen readers.
  useEffect(() => {
    shellRef.current?.toggleAttribute("inert", confirmCall !== null);
  }, [confirmCall]);

  const addTurn = useCallback((turn: Omit<Turn, "id">) => {
    setTurns((prev) => [...prev, { ...turn, id: nextId.current++ }]);
  }, []);

  const apply = useCallback(
    (step: Step) => {
      setPendingContact(null);
      if (step.kind === "say") addTurn({ role: "saathi", text: step.text, examples: step.examples });
      else if (step.kind === "clarify-contact") {
        addTurn({ role: "saathi", text: step.text, options: step.options });
        setPendingContact(step.options);
      } else if (step.kind === "confirm-call") setConfirmCall(step.contact);
    },
    [addTurn],
  );

  const handleText = useCallback(
    (text: string) => {
      addTurn({ role: "user", text });
      const ctx = { t, contacts, now: new Date() };
      const outcome = parseCommand(text, { contacts, now: ctx.now, uiLang: lang });
      if (pendingContact) {
        // A full new command (e.g. "WhatsApp kholo") replaces the question instead of being read as a name.
        const isNewCommand = outcome.result.intent !== "unknown" && outcome.result.intent !== "confirm_yes" && outcome.result.intent !== "confirm_no";
        apply(isNewCommand ? decide(outcome, ctx) : resolveContactAnswer(outcome, findContact(text, contacts), pendingContact, ctx));
        return;
      }
      apply(decide(outcome, ctx));
    },
    [addTurn, apply, contacts, lang, pendingContact, t],
  );

  const closeConfirm = useCallback(() => {
    setConfirmCall(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const onConfirmYes = useCallback(() => {
    if (!confirmCall) return;
    const url = telUrl(confirmCall.phone);
    closeConfirm();
    if (!url) {
      addTurn({ role: "saathi", text: t.replies.cancelled });
      return;
    }
    opener.open(url);
    // Honesty rule: announce the call only after the tel: link has been triggered.
    addTurn({ role: "saathi", text: t.replies.callStarted(confirmCall.name) });
  }, [addTurn, closeConfirm, confirmCall, t]);

  const onConfirmNo = useCallback(() => {
    closeConfirm();
    addTurn({ role: "saathi", text: t.replies.cancelled });
  }, [addTurn, closeConfirm, t]);

  const onQuickAction = useCallback(
    (key: ActionKey) => {
      const now = new Date();
      if (key === "call") apply({ kind: "clarify-contact", text: t.replies.whoToCall, options: contacts });
      if (key === "time") apply({ kind: "say", text: `${t.replies.timeNow(now)} ${t.replies.dateToday(now)}` });
    },
    [apply, contacts, t],
  );

  const ctx = useMemo(() => ({ lang, t, setLang }), [lang, t, setLang]);

  return (
    <LangContext.Provider value={ctx}>
      <div ref={shellRef}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-3 focus:text-brand-ink"
        >
          {t.skipToMain}
        </a>
        <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 px-4 pb-10 pt-6">
          <header className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <img src="/favicon.svg" alt="" className="h-12 w-12" />
              <div>
                <h1 className="text-3xl font-bold tracking-tight">SunoSaathi</h1>
                <p className="text-lg text-muted">{t.tagline}</p>
              </div>
            </div>
            <LanguageSwitcher />
          </header>

          <main id="main" className="flex flex-col gap-6">
            <CapabilityStatus caps={caps} />

            <section className="flex flex-col items-center gap-3 py-2" aria-label={t.micLabel}>
              <button
                type="button"
                disabled
                aria-describedby="mic-note"
                className="flex h-36 w-36 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg ring-8 ring-brand/15 disabled:opacity-60"
              >
                <svg viewBox="0 0 24 24" className="h-14 w-14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
                <span className="sr-only">{t.micLabel}</span>
              </button>
              <p id="mic-note" className="text-center text-base text-muted">
                {t.micComing}
              </p>
            </section>

            <Conversation turns={turns} onExample={handleText} onPickContact={(c) => apply({ kind: "confirm-call", contact: c })} />
            <CommandBox ref={inputRef} onSubmit={handleText} />
            <QuickActions enabled={ENABLED_ACTIONS} onAction={onQuickAction} />
          </main>

          <footer className="mt-auto border-t border-line pt-4 text-sm text-muted">{t.footerHonesty}</footer>
        </div>
      </div>

      {confirmCall && (
        <ConfirmDialog
          title={t.confirm.callTitle(confirmCall.name)}
          body={t.confirm.callBody}
          detail={confirmCall.phone}
          detailLabel={t.confirm.demoNumber}
          badge={t.labels.opensApp}
          onYes={onConfirmYes}
          onNo={onConfirmNo}
        />
      )}
    </LangContext.Provider>
  );
}
