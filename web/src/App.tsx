import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HTML_LANG, LangContext, STRINGS, isLang, type Lang, type Strings } from "./i18n";
import { readJSON, writeJSON } from "./state/storage";
import { loadContacts, makeContact, saveContacts, upsertContact } from "./state/contacts";
import { addReminder, dueReminders, loadReminders, saveReminders, upcoming, type Reminder } from "./state/reminders";
import { useVoices, useCapabilities } from "./speech/useCapabilities";
import { bestVoice, speaksDevanagari } from "./speech/capabilities";
import { fallbackVoice, isRemote, onlyMaleVoices } from "./speech/voices";
import { useSpeaker } from "./speech/useSpeaker";
import { EARPHONE_MIC_REOPEN_DELAY_MS, MIC_REOPEN_DELAY_MS } from "./speech/voiceLoop";
import { useVoiceLoop } from "./speech/useVoiceLoop";
import type { MicError, SessionEnd } from "./speech/voiceLoop";
import { parseCommand, relationForWord, type Contact } from "./engine";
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
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { CapabilityStatus } from "./components/CapabilityStatus";
import { CommandBox } from "./components/CommandBox";
import { CommandPanel, cardText, type Card, type CardLink, type Entry } from "./components/CommandPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { BottomBar, type BarKey } from "./components/BottomBar";
import { SettingsSheet } from "./components/SettingsSheet";
import { HistorySheet } from "./components/HistorySheet";
import { Icon } from "./components/Icon";
import { ContactsScreen } from "./components/ContactsScreen";
import { EarphoneBanner } from "./components/EarphoneTip";
import { detectBluetoothInput } from "./speech/bluetooth";
import { ReminderAlert } from "./components/ReminderAlert";
import { MicArea, type Activity } from "./components/MicArea";
import { MicIndicator } from "./components/MicIndicator";
import { VoiceSettings } from "./components/VoiceSettings";
import { FirstRun, firstRunSpeech } from "./components/FirstRun";
import { barKeys } from "./components/BottomBar";
import { loadProfile, saveProfile, type Profile } from "./state/profile";

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isLevel = (v: unknown): v is number => typeof v === "number" && v >= 0.4 && v <= 1;
const isRate = (v: unknown): v is number => typeof v === "number" && v >= 0.7 && v <= 1.3;
type VoicePrefs = Partial<Record<Lang, string>>;
const isVoicePrefs = (v: unknown): v is VoicePrefs =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every((x) => typeof x === "string");
const REMINDER_CHECK_MS = 5000;

/** The words to speak for a plan (may come from a different string table than the display). */
function speechOf(p: Plan, s: Strings, now: Date, opened = true): string {
  switch (p.kind) {
    case "ask":
      return p.question;
    case "confirm":
      return `${confirmCopy(p.task, s, now).title} ${s.confirm.prompt}`;
    case "open":
      return opened ? p.status : s.result.blocked;
    default:
      return p.text;
  }
}

/** A finished task ends the voice session; questions, confirmations and "didn't understand" keep it open. */
function finishesTask(p: Plan): boolean {
  if (p.kind === "ask" || p.kind === "confirm") return false;
  if (p.kind === "say" && p.examples) return false;
  return true;
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(() => readJSON<Lang>("lang", "hinglish", isLang));
  const t = STRINGS[lang];
  const { voices, ready: voicesReady } = useVoices();
  // The chosen voice is remembered per language ("auto" = no entry).
  const [voicePrefs, setVoicePrefs] = useState<VoicePrefs>(() => readJSON<VoicePrefs>("voicePrefs", {}, isVoicePrefs));
  const voiceURI = voicePrefs[lang] ?? null;
  const setVoiceURI = useCallback(
    (uri: string | null) =>
      setVoicePrefs((prev) => {
        const next = { ...prev };
        if (uri) next[lang] = uri;
        else delete next[lang];
        writeJSON("voicePrefs", next);
        return next;
      }),
    [lang],
  );
  const [preferLocal, setPreferLocal] = useState<boolean>(() => readJSON("preferLocal", true, isBool));
  const [rate, setRate] = useState<number>(() => readJSON("voiceRate", 0.95, isRate));
  const rawCaps = useCapabilities(lang, voices, voiceURI, preferLocal);
  // Until Chrome has loaded its voices, do not report "no voice" (it may just be loading).
  const caps = voicesReady ? rawCaps : { ...rawCaps, voiceForLang: true, limited: !rawCaps.recognition };
  // Re-picked whenever the voice list changes; never a voice picked before voices loaded.
  const voice = useMemo(() => (voicesReady ? bestVoice(voices, lang, voiceURI, preferLocal) : null), [voicesReady, voices, lang, voiceURI, preferLocal]);
  const retryVoice = useMemo(() => (voice && isRemote(voice) ? fallbackVoice(voices, lang, voice) : null), [voice, voices, lang]);
  const [maleHintSeen, setMaleHintSeen] = useState<boolean>(() => readJSON("maleHintSeen", false, isBool));
  const [voiceNotice, setVoiceNotice] = useState("");
  // Hindi and Hinglish replies are spoken in Devanagari by a Hindi voice; the Roman text stays on screen.
  const st: Strings = STRINGS[lang === "hinglish" && speaksDevanagari(voice) ? "hi" : lang];

  const [contacts, setContacts] = useState<Contact[]>(() => loadContacts());
  const [reminders, setReminders] = useState<Reminder[]>(() => loadReminders());
  const [speechOn, setSpeechOn] = useState<boolean>(() => readJSON("speech", true, isBool));
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);
  // Captions-only is one of the profile modes: no speech, everything on screen.
  const captionsOnly = profile.captions;
  const setCaptionsOnly = useCallback((on: boolean) => updateProfile({ captions: on }), [updateProfile]);
  const [announcement, setAnnouncement] = useState("");
  const [brightness, setBrightness] = useState<number>(() => readJSON("brightness", 1, isLevel));

  const [entry, setEntry] = useState<Entry | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmTask, setConfirmTask] = useState<Task | null>(null);
  const [heardInDialog, setHeardInDialog] = useState("");
  const [contactsOpen, setContactsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Bluetooth earphone tip: shown once, only as advice; no setting changes by itself.
  const [btTipSeen, setBtTipSeen] = useState<boolean>(() => readJSON("btTipSeen", false, isBool));
  const [btDevice, setBtDevice] = useState<string | null>(null);
  const [popupHelpSeen, setPopupHelpSeen] = useState<boolean>(() => readJSON("popupHelpSeen", false, isBool));
  const [alert, setAlert] = useState<Reminder | null>(null);

  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  /* ---------------------------------------------------- voice in & out */
  const handlers = useRef({
    onCommand: (_: string) => {},
    onWake: () => {},
    onSessionEnd: (_: SessionEnd) => {},
    onLowConfidence: () => {},
    onError: (_: MicError) => {},
  });
  const { loop, state: micState, interim } = useVoiceLoop(lang, {
    onCommand: (x) => handlers.current.onCommand(x),
    onWake: () => handlers.current.onWake(),
    onSessionEnd: (r) => handlers.current.onSessionEnd(r),
    onLowConfidence: () => handlers.current.onLowConfidence(),
    onError: (e) => handlers.current.onError(e),
  });
  const speaker = useSpeaker({
    voice,
    // Simple mode speaks more slowly.
    rate: profile.simple ? Math.max(0.7, +(rate * 0.85).toFixed(2)) : rate,
    enabled: speechOn && !captionsOnly,
    earphone: profile.earphone,
    // Speak only once recognition has really stopped; the mic reopens after a quiet gap.
    onPause: (done) => loop.pauseForSpeech(done),
    onResume: () => loop.resumeAfterSpeech(),
    // A stalled online voice is retried once with the next best local voice, then text only.
    fallback: retryVoice,
    onTextOnly: () => setVoiceNotice(STRINGS[lang].voice.stalled),
  });
  useEffect(() => loop.setReopenDelay(profile.earphone ? EARPHONE_MIC_REOPEN_DELAY_MS : MIC_REOPEN_DELAY_MS), [loop, profile.earphone]);

  /* ------------------------------------------------------- persistence */
  useEffect(() => void writeJSON("speech", speechOn), [speechOn]);
  // Text size, contrast and mode classes live on <html> so every component follows them.
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = profile.textSize === 100 ? "" : `${profile.textSize}%`;
    if (profile.highContrast) root.setAttribute("data-contrast", "high");
    else root.removeAttribute("data-contrast");
    root.classList.toggle("mode-handsfree", profile.handsFree);
    root.classList.toggle("mode-simple", profile.simple);
    root.classList.toggle("mode-screenreader", profile.screenReader);
    root.classList.toggle("mode-captions", profile.captions);
  }, [profile]);
  useEffect(() => void writeJSON("preferLocal", preferLocal), [preferLocal]);
  useEffect(() => void writeJSON("voiceRate", rate), [rate]);
  useEffect(() => {
    writeJSON("brightness", brightness);
    // In-app dimming only. The phone's own brightness is out of a browser's reach.
    document.documentElement.style.filter = brightness < 1 ? `brightness(${brightness})` : "";
  }, [brightness]);
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);
  const blocking = confirmTask !== null || contactsOpen || alert !== null || settingsOpen || historyOpen || !profile.setupDone;
  useEffect(() => {
    shellRef.current?.toggleAttribute("inert", blocking);
  }, [blocking]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeJSON("lang", next);
  }, []);

  const ctx = useCallback(
    (strings: Strings = t, now = new Date()): PlanContext => ({ t: strings, lang, contacts, now, mobile: isMobileDevice(), reminders, simple: profile.simple }),
    [t, lang, contacts, reminders, profile.simple],
  );
  /** Plan once for the screen and once for speech, with the same clock. */
  const dual = useCallback(
    (fn: (c: PlanContext) => Plan | null): { p: Plan | null; sp: Plan | null } => {
      const now = new Date();
      const p = fn(ctx(t, now));
      return { p, sp: st === t ? null : fn(ctx(st, now)) };
    },
    [ctx, st, t],
  );

  /* ------------------------------------------------- the action view */
  const push = useCallback((said: string | null, pressed: string | null, understood: string, card: Card) => {
    setEntry((prev) => {
      if (prev) setHistory((h) => [...h, prev].slice(-20));
      return { id: nextId.current++, said, pressed, understood, card };
    });
  }, []);
  const updateCard = useCallback((card: Card) => setEntry((prev) => (prev ? { ...prev, card } : prev)), []);
  /** Show text from the display table and speak the same message from the speech table. */
  const speakPair = useCallback((pick: (s: Strings) => string, force = false) => speaker.speak(pick(st), { force }), [speaker, st]);

  /**
   * Every link goes through opener.open. If the browser refuses (no recent tap,
   * e.g. after a voice command), say so and show one big link: tapping it is
   * the user gesture the browser wants. Never claim it opened.
   */
  const openWithStatus = useCallback(
    (url: string, status: string): { ok: boolean; card: Card } => {
      const ok = opener.open(url);
      if (ok) return { ok, card: { kind: "result", tone: "ok", text: status } };
      return {
        ok,
        card: {
          kind: "result",
          tone: "warn",
          text: t.result.blocked,
          link: { url, label: t.panel.openLink, status, required: true },
          popupHelp: !popupHelpSeen && /^https?:/i.test(url),
        },
      };
    },
    [popupHelpSeen, t],
  );

  const onLinkOpened = useCallback(
    (link: CardLink) => {
      if (!link.status) return;
      updateCard({ kind: "result", tone: "ok", text: link.status });
    },
    [updateCard],
  );

  const dismissPopupHelp = useCallback(() => {
    setPopupHelpSeen(true);
    writeJSON("popupHelpSeen", true);
    setEntry((prev) => (prev && prev.card.kind === "result" ? { ...prev, card: { ...prev.card, popupHelp: false } } : prev));
  }, []);

  const present = useCallback(
    (p: Plan, said: string | null, pressed: string | null = null, sp: Plan | null = null) => {
      setPending(null);
      const now = new Date();
      const speechPlan = sp ?? p;
      const speechStrings = sp ? st : t;
      // Questions and confirmations keep the conversation open so the answer can be spoken.
      if (micState !== "off" && (p.kind === "ask" || p.kind === "confirm")) loop.beginSession();
      let opened = true;
      switch (p.kind) {
        case "ask":
          setPending(p.pending);
          push(said, pressed, p.understood, { kind: "ask", question: p.question, options: p.options, quick: p.quick });
          break;
        case "confirm":
          setHeardInDialog("");
          setConfirmTask(p.task);
          push(said, pressed, p.understood, { kind: "waiting" });
          break;
        case "open": {
          const r = openWithStatus(p.url, p.status);
          opened = r.ok;
          push(said, pressed, p.understood, r.card);
          break;
        }
        case "say":
          push(said, pressed, p.understood, { kind: "result", tone: "info", text: p.text, examples: p.examples, showReminders: p.showReminders });
          break;
        case "mode":
          setCaptionsOnly(p.mode === "captions");
          if (p.mode === "voice") setSpeechOn(true);
          push(said, pressed, p.understood, { kind: "result", tone: "ok", text: p.text });
          break;
        case "brightness":
          setBrightness((b) => (p.direction === "down" ? Math.max(0.4, +(b - 0.2).toFixed(2)) : Math.min(1, +(b + 0.2).toFixed(2))));
          push(said, pressed, p.understood, { kind: "result", tone: "ok", text: p.text });
          break;
      }
      if (p.kind === "mode" && p.mode === "captions") speaker.cancel();
      else speaker.speak(speechOf(speechPlan, speechStrings, now, opened), { force: p.kind === "mode" });
      if (finishesTask(p)) loop.endSession("done");
    },
    [loop, micState, openWithStatus, push, speaker, st, t],
  );

  const handleText = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      if (pending) {
        const { p, sp } = dual((c) => answer(text, pending, c));
        if (p) return present(p, text, null, sp);
      }
      const { p, sp } = dual((c) => plan(parseCommand(text, { contacts: c.contacts, now: c.now, uiLang: lang }), c));
      present(p!, text, null, sp);
    },
    [dual, lang, pending, present],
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
      const saved = addReminder(task.time, task.what ?? t.reminders.alertTitle);
      if (!saved) {
        updateCard({ kind: "result", tone: "warn", text: t.result.reminderFailed });
        speakPair((s) => s.result.reminderFailed);
      } else {
        setReminders(loadReminders());
        const line = (s: Strings) => `${s.result.reminderSet(s.when(new Date(saved.time), new Date()), saved.text)} ${s.result.reminderOpenOnly}`;
        updateCard({ kind: "result", tone: "ok", text: line(t), showReminders: true });
        speakPair(line);
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
        } catch {
          /* notifications unavailable */
        }
      }
      loop.endSession("done");
      return;
    }
    if (task.type === "save_contact" && task.name && task.phone) {
      // Say "saved" only after the list was written to storage and read back.
      const { contacts: next, contact, saved } = upsertContact(contacts, task.name, task.phone, relationForWord(task.name));
      if (saved) {
        setContacts(next);
        updateCard({ kind: "result", tone: "ok", text: t.result.saved(contact.name) });
        speakPair((s) => s.result.saved(contact.name));
      } else {
        updateCard({ kind: "result", tone: "warn", text: t.result.contactSaveFailed });
        speakPair((s) => s.result.contactSaveFailed);
      }
      loop.endSession("done");
      return;
    }
    const h = handoff(task, t);
    if (!h) {
      updateCard({ kind: "result", tone: "warn", text: t.result.cancelled });
      speakPair((s) => s.result.cancelled);
      loop.endSession("done");
      return;
    }
    const { ok, card } = openWithStatus(h.url, h.status);
    updateCard(card.kind === "result" ? { ...card, saveOffer: h.saveOffer } : card);
    speaker.speak(ok ? (handoff(task, st)?.status ?? h.status) : st.result.blocked);
    loop.endSession("done");
  }, [closeConfirm, confirmTask, contacts, loop, openWithStatus, speakPair, speaker, st, t, updateCard]);

  const onConfirmNo = useCallback(
    (pick: (s: Strings) => string = (s) => s.result.cancelled) => {
      closeConfirm();
      updateCard({ kind: "result", tone: "info", text: pick(t) });
      speakPair(pick);
      loop.endSession("done");
    },
    [closeConfirm, loop, speakPair, t, updateCard],
  );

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
      updateCard({ kind: "result", tone: "ok", text: t.result.saved(c.name) });
      speakPair((s) => s.result.saved(c.name));
    },
    [entry, speakPair, t, updateCard],
  );

  /* ------------------------------------------- voice loop callbacks */
  handlers.current = {
    onCommand: (text) => {
      if (confirmTask) {
        const intent = parseCommand(text, { contacts, now: new Date(), uiLang: lang }).result.intent;
        if (intent === "confirm_yes") return onConfirmYes();
        if (intent === "confirm_no") return onConfirmNo();
        setHeardInDialog(text);
        speakPair((s) => s.confirm.prompt);
        return;
      }
      handleText(text);
    },
    onWake: () => speakPair((s) => s.voice.greet),
    onSessionEnd: (reason) => {
      if (reason === "done") return;
      const pick = (s: Strings) => (reason === "stop" ? s.voice.stopped : s.voice.silence);
      setPending(null);
      if (confirmTask) return onConfirmNo(pick);
      push(null, null, t.voice.state.wake, { kind: "result", tone: "info", text: pick(t) });
      speakPair(pick);
    },
    onLowConfidence: () => {
      push(null, null, t.understood.unknown, { kind: "result", tone: "warn", text: t.voice.again });
      speakPair((s) => s.voice.again);
    },
    onError: (err) => {
      // An automatic start on page load can be refused because nobody has tapped yet: say that, not "permission denied".
      const wasAuto = autoStarted.current;
      autoStarted.current = false;
      const pick = (s: Strings) => (wasAuto && err === "denied" ? s.modes.needsTap : s.mic[err]);
      if (confirmTask) return setHeardInDialog(pick(t));
      push(null, null, t.status.error, { kind: "result", tone: "warn", text: pick(t) });
      speakPair(pick);
    },
  };

  // Hands-free: try to open the mic when the page loads. Chrome may refuse until the first tap; onError then says so.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (profile.setupDone && profile.handsFree && caps.recognition && loop.state === "off") {
      autoStarted.current = true;
      loop.start();
    }
    // Only on first load / when hands-free is switched on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.setupDone, profile.handsFree, caps.recognition]);

  const stopListening = useCallback(() => {
    loop.stop();
    speaker.cancel();
  }, [loop, speaker]);

  /**
   * Keyboard: Esc = stop listening (inside the confirmation Esc means "Nahi"),
   * Space = mic, and in hands-free mode 1–8 = the bottom-bar tasks.
   * Ignored while typing or when a dialog is open.
   */
  const barRef = useRef<(key: BarKey, label: string) => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      const dialogOpen = !!confirmTask || contactsOpen || !!alert || settingsOpen || historyOpen || !profile.setupDone;
      if (e.key === "Escape" && micState !== "off" && !dialogOpen) return stopListening();
      if (typing || dialogOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === " " && !(el && (el.tagName === "BUTTON" || el.tagName === "A"))) {
        e.preventDefault();
        if (!caps.recognition) return;
        if (micState === "off") loop.start();
        else loop.beginSession();
        return;
      }
      const n = Number(e.key);
      if (profile.handsFree && n >= 1) {
        const keys = barKeys(profile.simple);
        const key = keys[n - 1];
        if (key) {
          e.preventDefault();
          barRef.current(key, t.bar[key]);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [alert, caps.recognition, confirmTask, contactsOpen, historyOpen, loop, micState, profile, settingsOpen, stopListening, t]);

  /* ------------------------------------------- Bluetooth earphone tip */
  // Device labels exist only after mic permission, so look whenever the mic state changes while it
  // is on (wake word or listening), and again if an audio device is plugged in while the app is open.
  const micListening = micState !== "off";
  useEffect(() => {
    if (btTipSeen || btDevice) return;
    let alive = true;
    const check = () => void detectBluetoothInput().then((label) => alive && label && setBtDevice(label));
    if (micListening) check();
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    md?.addEventListener?.("devicechange", check);
    return () => {
      alive = false;
      md?.removeEventListener?.("devicechange", check);
    };
  }, [btDevice, btTipSeen, micListening, micState]);
  const dismissBtTip = useCallback(() => {
    setBtTipSeen(true);
    writeJSON("btTipSeen", true);
  }, []);

  /* ------------------------------------------- announcements and focus */
  // One live region announces every state; screen-reader mode adds mic changes and moves focus to results.
  useEffect(() => {
    if (!entry) return;
    const c = entry.card;
    if (c.kind === "waiting" && confirmTask) setAnnouncement(t.modes.announceConfirm(confirmCopy(confirmTask, t, new Date()).title));
    else setAnnouncement(`${entry.understood}. ${cardText(c, t)}`);
    if (profile.screenReader && c.kind !== "waiting") {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="action-text"]')?.focus());
    }
  }, [entry, confirmTask, profile.screenReader, t]);
  useEffect(() => {
    if (profile.screenReader) setAnnouncement(t.voice.state[micState]);
  }, [micState, profile.screenReader, t]);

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
      speaker.speak(`${st.reminders.alertTitle}: ${due[0].text}`);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("SunoSaathi", { body: due[0].text });
      } catch {
        /* notifications unavailable */
      }
    };
    check();
    const id = setInterval(check, REMINDER_CHECK_MS);
    return () => clearInterval(id);
  }, [alert, reminders, speaker, st]);

  const removeReminder = useCallback((id: string) => {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveReminders(next);
      return next;
    });
  }, []);

  /* ------------------------------------------------ tiles and buttons */
  const run = (fn: (c: PlanContext) => Plan, pressed: string) => {
    const { p, sp } = dual(fn);
    present(p!, null, pressed, sp);
  };

  const onStart = (key: Starter, label: string) => run((c) => startFlow(key, c), label);

  const onBar = (key: BarKey, label: string) => onStart(key, label);
  barRef.current = onBar;

  /** Logo button: clear the view and go back to the start. */
  const goHome = () => {
    speaker.cancel();
    setPending(null);
    loop.endSession("done");
    setEntry((prev) => {
      if (prev) setHistory((h) => [...h, prev].slice(-20));
      return null;
    });
    window.scrollTo?.({ top: 0, behavior: "smooth" });
    inputRef.current?.focus();
  };

  const onPickContact = (c: Contact) => {
    const task = pending?.task;
    const base: Task = task && task.type !== "emergency" && task.type !== "reminder" && task.type !== "save_contact" ? task : { type: "call" };
    run((pc) => planTask({ ...base, to: { name: c.name, phone: c.phone, contactId: c.id } } as Task, pc), c.name);
  };

  const onQuick = (q: QuickOpen) => run((c) => ({ kind: "open", understood: c.t.understood.youtube(null), url: q.url, status: c.t.result.opened("YouTube") }), q.label);

  const activity: Activity = micState === "off" ? "off" : confirmTask && micState !== "speaking" ? "waiting" : micState;
  const confirm = confirmTask ? confirmCopy(confirmTask, t, new Date()) : null;
  const langCtx = useMemo(() => ({ lang, t, setLang }), [lang, t, setLang]);
  const pendingReminders = upcoming(reminders, new Date()).filter((r) => !r.fired);

  return (
    <LangContext.Provider value={langCtx}>
      {micState !== "off" && <MicIndicator activity={activity} onStop={stopListening} />}
      <div ref={shellRef}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand focus:px-4 focus:py-3 focus:text-brand-ink"
        >
          {t.skipToMain}
        </a>
        <div className={`pb-bar mx-auto flex min-h-screen w-full max-w-xl flex-col gap-4 px-4 ${micState !== "off" ? "pt-under-indicator" : "pt-3"}`}>
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* A heading may contain a button, not the other way round. */}
              <h1 className="text-2xl font-bold tracking-tight">
                <button type="button" onClick={goHome} aria-label={`SunoSaathi — ${t.menu.home}`} className="flex min-h-[3rem] items-center gap-2 rounded-xl">
                  <img src="/favicon.svg" alt="" className="h-9 w-9" />
                  SunoSaathi
                </button>
              </h1>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  aria-label={t.menu.history(history.length)}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-surface ring-1 ring-line"
                >
                  <Icon name="history" className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label={t.menu.settings}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-surface ring-1 ring-line"
                >
                  <Icon name="settings" className="h-6 w-6" />
                </button>
              </div>
            </div>
            <LanguageSwitcher big={profile.simple} />
            {(caps.limited || (lang !== "en" && caps.synthesis && !caps.hindiVoice)) && <CapabilityStatus caps={caps} />}
          </header>

          <main id="main" tabIndex={-1} className="flex flex-col gap-4 outline-none">
            {voicesReady && !maleHintSeen && onlyMaleVoices(voices, lang) && (
              <section role="region" aria-label={t.voice.settings} data-testid="male-voice-hint" className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4 text-lg ring-2 ring-warn">
                <p className="min-w-0 flex-[1_1_16rem]">{t.voice.onlyMale}</p>
                <button
                  type="button"
                  onClick={() => {
                    setMaleHintSeen(true);
                    writeJSON("maleHintSeen", true);
                  }}
                  className="min-h-[3.5rem] grow rounded-2xl bg-brand px-4 font-bold text-brand-ink"
                >
                  {t.voice.ok}
                </button>
              </section>
            )}
            {voiceNotice && (
              <p role="status" data-testid="voice-notice" className="rounded-2xl bg-surface p-4 text-lg ring-1 ring-line">
                {voiceNotice}
              </p>
            )}
            {btDevice && !btTipSeen && (
              <EarphoneBanner
                device={btDevice}
                speechOn={speechOn && !captionsOnly}
                onDismiss={dismissBtTip}
                onSpeechOff={() => {
                  setSpeechOn(false);
                  dismissBtTip();
                }}
              />
            )}
            <MicArea
              available={caps.recognition}
              state={micState}
              activity={activity}
              interim={interim}
              onStart={() => loop.start()}
              onStop={stopListening}
              onTalkNow={() => loop.beginSession()}
              captions={profile.captions}
              keysHint={profile.handsFree}
              spoken={speaker.caption}
            />
            <CommandPanel
              entry={entry}
              reminders={pendingReminders}
              host={typeof window !== "undefined" ? window.location.host || "localhost" : "localhost"}
              onPickContact={onPickContact}
              onExample={handleText}
              onQuick={onQuick}
              onSave={onSave}
              onRemoveReminder={removeReminder}
              onLinkOpened={onLinkOpened}
              onDismissPopupHelp={dismissPopupHelp}
              formatWhen={(iso) => t.when(new Date(iso), new Date())}
            />
            <CommandBox ref={inputRef} onSubmit={handleText} />
          </main>
        </div>
        <BottomBar onPress={onBar} simple={profile.simple} showKeys={profile.handsFree} />
      </div>

      {/* Every state change is announced here for screen readers (and is also visible on screen). */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="announcer">
        {announcement}
      </div>

      {confirmTask && confirm && (
        <ConfirmDialog
          title={confirm.title}
          body={confirm.body}
          details={confirm.details}
          badge={confirmTask.type === "reminder" ? t.settings.reminders : confirmTask.type === "save_contact" ? t.settings.contacts : t.labels.opensApp}
          onYes={onConfirmYes}
          onNo={() => onConfirmNo()}
          onVoice={caps.recognition ? () => loop.beginSession() : undefined}
          listening={micState === "listening"}
          heard={micState === "listening" ? interim : heardInDialog}
        />
      )}
      {contactsOpen && (
        <ContactsScreen
          contacts={contacts}
          onChange={(next) => {
            setContacts(next);
            return saveContacts(next);
          }}
          onClose={() => {
            setContactsOpen(false);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
        />
      )}
      {settingsOpen && (
        <SettingsSheet
          speechOn={speechOn}
          captionsOnly={captionsOnly}
          brightness={brightness}
          reminderCount={pendingReminders.length}
          onSpeech={(on) => {
            setSpeechOn(on);
            if (on) setCaptionsOnly(false);
          }}
          profile={profile}
          onProfile={updateProfile}
          onRerunSetup={() => {
            setSettingsOpen(false);
            updateProfile({ setupDone: false });
          }}
          onResetBrightness={() => setBrightness(1)}
          onContacts={() => {
            setSettingsOpen(false);
            setContactsOpen(true);
          }}
          onReminders={() => {
            setSettingsOpen(false);
            run((c) => remindersSummary(c), t.settings.reminders);
          }}
          onClose={() => setSettingsOpen(false)}
        >
          <VoiceSettings
            voices={voices}
            current={voice}
            preferredURI={voiceURI}
            preferLocal={preferLocal}
            onPreferLocal={setPreferLocal}
            rate={rate}
            hindiVoice={caps.hindiVoice}
            onVoice={(uri) => {
              setVoiceURI(uri);
              setVoiceNotice("");
            }}
            onRate={setRate}
            onPreview={() => speaker.speak(st.voice.sample, { force: true })}
          />
        </SettingsSheet>
      )}
      {!profile.setupDone && (
        <FirstRun
          profile={profile}
          onChange={updateProfile}
          onLang={setLang}
          onReadAloud={() => speaker.speak(firstRunSpeech(st), { force: true })}
          onDone={() => {
            updateProfile({ setupDone: true });
            // This click is the user gesture Chrome needs to open the mic.
            if (profile.handsFree && caps.recognition) loop.start();
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
        />
      )}
      {historyOpen && <HistorySheet history={history} onClose={() => setHistoryOpen(false)} />}
      {alert && <ReminderAlert reminder={alert} onDismiss={() => setAlert(null)} />}
    </LangContext.Provider>
  );
}
