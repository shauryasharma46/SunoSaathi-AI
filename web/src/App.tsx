import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HTML_LANG, LangContext, STRINGS, isLang, type Lang } from "./i18n";
import { readJSON, writeJSON } from "./state/storage";
import { loadContacts, makeContact, saveContacts } from "./state/contacts";
import { addReminder, dueReminders, loadReminders, saveReminders, upcoming, type Reminder } from "./state/reminders";
import { useVoices, useCapabilities } from "./speech/useCapabilities";
import { useSpeaker } from "./speech/useSpeaker";
import { useRecognition, type MicError } from "./speech/useRecognition";
import { parseCommand, siteById, type Contact } from "./engine";
import {
  answer,
  confirmCopy,
  handoff,
  plan,
  planTask,
  remindersSummary,
  startFlow,
  type Pending,
  type Plan,
  type PlanContext,
  type QuickOpen,
  type Starter,
  type Task,
} from "./assistant/planner";
import { opener, isMobileDevice } from "./actions/opener";
import { whatsappHomeUrl } from "./actions/links";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { CapabilityStatus } from "./components/CapabilityStatus";
import { CommandBox } from "./components/CommandBox";
import { CommandPanel, type Card, type Entry } from "./components/CommandPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ActionTiles, type Shortcut } from "./components/ActionTiles";
import { BottomBar, type BarKey } from "./components/BottomBar";
import { ContactsScreen } from "./components/ContactsScreen";
import { ReminderAlert } from "./components/ReminderAlert";
import { MicArea, type Activity } from "./components/MicArea";
import { SettingsBar } from "./components/SettingsBar";

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isLevel = (v: unknown): v is number => typeof v === "number" && v >= 0.4 && v <= 1;
const REMINDER_CHECK_MS = 5000;

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => readJSON<Lang>("lang", "hinglish", isLang));
  const t = STRINGS[lang];
  const voices = useVoices();
  const caps = useCapabilities(lang, voices);

  const [contacts, setContacts] = useState<Contact[]>(() => loadContacts());
  const [reminders, setReminders] = useState<Reminder[]>(() => loadReminders());
  const [speechOn, setSpeechOn] = useState<boolean>(() => readJSON("speech", true, isBool));
  const [captionsOnly, setCaptionsOnly] = useState<boolean>(() => readJSON("captionsOnly", false, isBool));
  const [brightness, setBrightness] = useState<number>(() => readJSON("brightness", 1, isLevel));

  const [entry, setEntry] = useState<Entry | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmTask, setConfirmTask] = useState<Task | null>(null);
  const [heardInDialog, setHeardInDialog] = useState("");
  const [contactsOpen, setContactsOpen] = useState(false);
  const [alert, setAlert] = useState<Reminder | null>(null);
  const [micError, setMicError] = useState(false);

  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const speaker = useSpeaker(lang, voices, speechOn && !captionsOnly);
  const say = speaker.speak;

  /* ------------------------------------------------------- persistence */
  useEffect(() => void writeJSON("speech", speechOn), [speechOn]);
  useEffect(() => void writeJSON("captionsOnly", captionsOnly), [captionsOnly]);
  useEffect(() => {
    writeJSON("brightness", brightness);
    // In-app dimming only. The phone's own brightness is out of a browser's reach.
    document.documentElement.style.filter = brightness < 1 ? `brightness(${brightness})` : "";
  }, [brightness]);
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);
  const blocking = confirmTask !== null || contactsOpen || alert !== null;
  useEffect(() => {
    shellRef.current?.toggleAttribute("inert", blocking);
  }, [blocking]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeJSON("lang", next);
  }, []);

  const ctx = useCallback(
    (): PlanContext => ({ t, lang, contacts, now: new Date(), mobile: isMobileDevice(), reminders }),
    [t, lang, contacts, reminders],
  );

  /* ------------------------------------------------- the action view */
  const push = useCallback((said: string | null, pressed: string | null, understood: string, card: Card) => {
    setEntry((prev) => {
      if (prev) setHistory((h) => [...h, prev].slice(-20));
      return { id: nextId.current++, said, pressed, understood, card };
    });
  }, []);
  const updateCard = useCallback((card: Card) => setEntry((prev) => (prev ? { ...prev, card } : prev)), []);

  const openWithStatus = useCallback(
    (url: string, status: string): { text: string; card: Card } => {
      const ok = opener.open(url);
      const text = ok ? status : t.result.blocked;
      const link = /^https?:/i.test(url) ? { url, label: t.panel.openLink } : undefined;
      return { text, card: { kind: "result", tone: ok ? "ok" : "warn", text, link } };
    },
    [t],
  );

  const present = useCallback(
    (p: Plan, said: string | null, pressed: string | null = null) => {
      setPending(null);
      setMicError(false);
      switch (p.kind) {
        case "ask":
          setPending(p.pending);
          push(said, pressed, p.understood, { kind: "ask", question: p.question, options: p.options, quick: p.quick });
          say(p.question);
          return;
        case "confirm": {
          setHeardInDialog("");
          setConfirmTask(p.task);
          push(said, pressed, p.understood, { kind: "waiting" });
          say(`${confirmCopy(p.task, t, new Date()).title} ${t.confirm.prompt}`);
          return;
        }
        case "open": {
          const { text, card } = openWithStatus(p.url, p.status);
          push(said, pressed, p.understood, card);
          say(text);
          return;
        }
        case "say":
          push(said, pressed, p.understood, { kind: "result", tone: "info", text: p.text, examples: p.examples, showReminders: p.showReminders });
          say(p.text);
          return;
        case "mode":
          setCaptionsOnly(p.mode === "captions");
          if (p.mode === "voice") setSpeechOn(true);
          push(said, pressed, p.understood, { kind: "result", tone: "ok", text: p.text });
          if (p.mode === "voice") say(p.text, true);
          else speaker.cancel();
          return;
        case "brightness":
          setBrightness((b) => (p.direction === "down" ? Math.max(0.4, +(b - 0.2).toFixed(2)) : Math.min(1, +(b + 0.2).toFixed(2))));
          push(said, pressed, p.understood, { kind: "result", tone: "ok", text: p.text });
          say(p.text);
          return;
      }
    },
    [openWithStatus, push, say, speaker, t],
  );

  const handleText = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      const c = ctx();
      if (pending) {
        const reply = answer(text, pending, c);
        if (reply) return present(reply, text);
      }
      present(plan(parseCommand(text, { contacts: c.contacts, now: c.now, uiLang: lang }), c), text);
    },
    [ctx, lang, pending, present],
  );

  /* ------------------------------------------------------ confirmation */
  const closeConfirm = useCallback(() => {
    setConfirmTask(null);
    setHeardInDialog("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const onConfirmYes = useCallback(() => {
    const task = confirmTask;
    if (!task) return;
    closeConfirm();
    if (task.type === "reminder" && task.time) {
      const what = task.what ?? t.reminders.alertTitle;
      const saved = addReminder(task.time, what);
      if (!saved) {
        updateCard({ kind: "result", tone: "warn", text: t.result.reminderFailed });
        say(t.result.reminderFailed);
        return;
      }
      setReminders(loadReminders());
      const text = `${t.result.reminderSet(t.when(new Date(saved.time), new Date()), saved.text)} ${t.result.reminderOpenOnly}`;
      updateCard({ kind: "result", tone: "ok", text, showReminders: true });
      say(text);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
      } catch {
        /* notifications unavailable */
      }
      return;
    }
    const h = handoff(task, t);
    if (!h) {
      updateCard({ kind: "result", tone: "warn", text: t.result.cancelled });
      say(t.result.cancelled);
      return;
    }
    const { text, card } = openWithStatus(h.url, h.status);
    updateCard(card.kind === "result" ? { ...card, saveOffer: h.saveOffer } : card);
    say(text);
  }, [closeConfirm, confirmTask, openWithStatus, say, t, updateCard]);

  const onConfirmNo = useCallback(() => {
    closeConfirm();
    updateCard({ kind: "result", tone: "info", text: t.result.cancelled });
    say(t.result.cancelled);
  }, [closeConfirm, say, t, updateCard]);

  const onSave = useCallback(
    (yes: boolean) => {
      const offer = entry?.card.kind === "result" ? entry.card.saveOffer : undefined;
      if (!offer || entry?.card.kind !== "result") return;
      if (!yes) return updateCard({ ...entry.card, saveOffer: undefined });
      const c = makeContact(offer.name, offer.phone, "");
      setContacts((prev) => {
        const next = [...prev, c];
        saveContacts(next);
        return next;
      });
      const text = t.result.saved(c.name);
      updateCard({ kind: "result", tone: "ok", text });
      say(text);
    },
    [entry, say, t, updateCard],
  );

  /* ------------------------------------------------------------- voice */
  const onFinal = (text: string) => {
    if (confirmTask) {
      const intent = parseCommand(text, { contacts, now: new Date(), uiLang: lang }).result.intent;
      if (intent === "confirm_yes") return onConfirmYes();
      if (intent === "confirm_no") return onConfirmNo();
      setHeardInDialog(text);
      return;
    }
    handleText(text);
  };
  const onMicError = (err: MicError) => {
    const text = t.mic[err];
    if (confirmTask) return setHeardInDialog(text);
    setMicError(true);
    push(null, null, t.status.error, { kind: "result", tone: "warn", text });
    say(text);
  };
  const rec = useRecognition({ lang, onFinal, onError: onMicError });
  const toggleMic = () => {
    if (rec.listening) return rec.stop();
    speaker.cancel();
    rec.start();
  };

  /* --------------------------------------------------------- reminders */
  useEffect(() => {
    const check = () => {
      if (alert) return;
      const due = dueReminders(reminders, new Date());
      if (!due.length) return;
      const ids = new Set(due.map((r) => r.id));
      const next = reminders.map((r) => (ids.has(r.id) ? { ...r, fired: true } : r));
      saveReminders(next);
      setReminders(next);
      setAlert(due[0]);
      say(`${t.reminders.alertTitle}: ${due[0].text}`);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("SunoSaathi", { body: due[0].text });
      } catch {
        /* notifications unavailable */
      }
    };
    check();
    const id = setInterval(check, REMINDER_CHECK_MS);
    return () => clearInterval(id);
  }, [alert, reminders, say, t]);

  const removeReminder = useCallback((id: string) => {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveReminders(next);
      return next;
    });
  }, []);

  /* ------------------------------------------------ tiles and buttons */
  const onStart = (key: Starter, label: string) => present(startFlow(key, ctx()), null, label);

  const onShortcut = (key: Shortcut, label: string) => {
    if (key === "status") {
      return present({ kind: "open", understood: t.understood.whatsappStatus, url: whatsappHomeUrl(isMobileDevice()), status: t.result.whatsappStatus }, null, label);
    }
    const site = siteById(key)!;
    const status = key === "reels" ? t.result.reels : key === "shorts" ? t.result.shorts : t.result.opened(site.name);
    present({ kind: "open", understood: t.understood.site(site.name), url: site.url, status }, null, label);
  };

  const onBar = (key: BarKey, label: string) => {
    if (key !== "home") return onStart(key, label);
    speaker.cancel();
    setPending(null);
    setEntry((prev) => {
      if (prev) setHistory((h) => [...h, prev].slice(-20));
      return null;
    });
    window.scrollTo?.({ top: 0, behavior: "smooth" });
    inputRef.current?.focus();
  };

  const onPickContact = (c: Contact) => {
    const task = pending?.task;
    const base: Task = task && task.type !== "emergency" && task.type !== "reminder" ? task : { type: "call" };
    present(planTask({ ...base, to: { name: c.name, phone: c.phone, contactId: c.id } } as Task, ctx()), null, c.name);
  };

  const onQuick = (q: QuickOpen) => present({ kind: "open", understood: t.understood.youtube(null), url: q.url, status: q.status }, null, q.label);

  const activity: Activity = rec.listening ? "listening" : confirmTask ? "waiting" : speaker.speaking ? "speaking" : micError ? "error" : "idle";
  const confirm = confirmTask ? confirmCopy(confirmTask, t, new Date()) : null;
  const langCtx = useMemo(() => ({ lang, t, setLang }), [lang, t, setLang]);
  const pendingReminders = upcoming(reminders, new Date()).filter((r) => !r.fired);

  return (
    <LangContext.Provider value={langCtx}>
      <div ref={shellRef}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-3 focus:text-brand-ink"
        >
          {t.skipToMain}
        </a>
        <div className="pb-bar mx-auto flex min-h-screen w-full max-w-xl flex-col gap-5 px-4 pt-5">
          <header className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <img src="/favicon.svg" alt="" className="h-11 w-11" />
              <div>
                <h1 className="text-3xl font-bold tracking-tight">SunoSaathi</h1>
                <p className="text-lg text-muted">{t.tagline}</p>
              </div>
            </div>
            <LanguageSwitcher />
            <CapabilityStatus caps={caps} />
            <SettingsBar
              speechOn={speechOn}
              captionsOnly={captionsOnly}
              brightness={brightness}
              reminderCount={pendingReminders.length}
              onSpeech={(on) => {
                setSpeechOn(on);
                if (on) setCaptionsOnly(false);
              }}
              onCaptions={setCaptionsOnly}
              onResetBrightness={() => setBrightness(1)}
              onContacts={() => setContactsOpen(true)}
              onReminders={() => present(remindersSummary(ctx()), null, t.settings.reminders)}
            />
          </header>

          <main id="main" className="flex flex-col gap-5">
            <MicArea available={caps.recognition} listening={rec.listening} interim={rec.interim} activity={activity} onToggle={toggleMic} />
            <CommandBox ref={inputRef} onSubmit={handleText} />
            <CommandPanel
              entry={entry}
              history={history}
              reminders={pendingReminders}
              onPickContact={onPickContact}
              onExample={handleText}
              onQuick={onQuick}
              onSave={onSave}
              onRemoveReminder={removeReminder}
              formatWhen={(iso) => t.when(new Date(iso), new Date())}
            />
            <ActionTiles onStart={onStart} onShortcut={onShortcut} />
          </main>

          <footer className="border-t border-line pt-4 text-sm text-muted">{t.footerHonesty}</footer>
        </div>
        <BottomBar onPress={onBar} />
      </div>

      {confirmTask && confirm && (
        <ConfirmDialog
          title={confirm.title}
          body={confirm.body}
          details={confirm.details}
          badge={confirmTask.type === "reminder" ? t.settings.reminders : t.labels.opensApp}
          onYes={onConfirmYes}
          onNo={onConfirmNo}
          onVoice={caps.recognition ? toggleMic : undefined}
          listening={rec.listening}
          heard={rec.listening ? rec.interim : heardInDialog}
        />
      )}
      {contactsOpen && (
        <ContactsScreen
          contacts={contacts}
          onAdd={(c) =>
            setContacts((prev) => {
              const next = [...prev, c];
              saveContacts(next);
              return next;
            })
          }
          onRemove={(id) =>
            setContacts((prev) => {
              const next = prev.filter((c) => c.id !== id);
              saveContacts(next);
              return next;
            })
          }
          onClose={() => {
            setContactsOpen(false);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
        />
      )}
      {alert && <ReminderAlert reminder={alert} onDismiss={() => setAlert(null)} />}
    </LangContext.Provider>
  );
}
