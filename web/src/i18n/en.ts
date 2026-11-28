import type { Strings } from "./types";
import { formatClock, formatDate, formatWhen } from "./format";

export const en: Strings = {
  languageName: "English",
  tagline: "You speak, your phone understands",
  chooseLanguage: "Choose language",
  skipToMain: "Skip to main content",
  statusReady: "Voice ready",
  statusLimited: "Limited",
  limitedReasonNoRecognition: "This browser has no speech recognition. Type below or use the buttons. Chrome works best.",
  limitedReasonNoVoice: "No English voice found on this device. Replies will be shown as text.",
  fullVoice: "Speaking and listening both work",
  micLabel: "Press to speak",
  micComing: "The microphone turns on in the next step. Type below for now.",
  typeHere: "Type here",
  typePlaceholder: "e.g. Call my son Rahul",
  send: "Send",
  quickActions: "Quick actions",
  comingNext: "Coming next",
  actions: {
    call: "Call",
    whatsapp: "WhatsApp message",
    reminder: "Medicine reminder",
    time: "Time and date",
    youtube: "YouTube",
    search: "Google search",
  },
  footerHonesty: "SunoSaathi does not control other apps on your phone. Calls and WhatsApp open only after you confirm.",

  conversation: {
    title: "Conversation",
    you: "You",
    saathi: "SunoSaathi",
    empty: "Type below, for example “Call my son Rahul”.",
  },

  labels: { working: "Working", opensApp: "Opens another app", demoOnly: "Demo only" },

  confirm: {
    callTitle: (name) => `Call ${name}?`,
    callBody: "Pressing Yes opens your phone's dialler.",
    demoNumber: "Demo number",
    yes: "Yes",
    no: "No",
    keysHint: "Keyboard: Y = Yes, N or Esc = No",
  },

  replies: {
    callStarted: (name) => `Starting the call to ${name}.`,
    cancelled: "Okay, nothing was done.",
    whoToCall: "Who do you want to call? Type a name or pick one below.",
    didYouMean: (name) => `Did you mean ${name}? Pick below.`,
    notFound: (heard) => `No contact named “${heard}”.`,
    giveUpContact: "Sorry, that name is not in your contacts. Nothing was done.",
    nothingToConfirm: "There is nothing to say yes or no to right now.",
    timeNow: (d) => `It is ${formatClock(d, "en")}.`,
    dateToday: (d) => `Today is ${formatDate(d, "en")}.`,
    unknown: "Sorry, I did not understand. Try saying:",
    examples: ["Call my son Rahul", "What time is it now?", "Remind me to take medicine tomorrow at 7 am"],
    understood: (s) => `Understood: ${s}.`,
    nextStep: "This action is connected in the next step.",
    summary: {
      whatsappMessage: (name, msg) => `WhatsApp message to ${name ?? "?"}${msg ? ` — “${msg}”` : ""}`,
      openWhatsapp: "open WhatsApp",
      youtube: (q) => (q ? `“${q}” on YouTube` : "open YouTube"),
      google: (q) => (q ? `search Google for “${q}”` : "Google search"),
      reminder: (when, what) => `${when ?? "?"} — ${what ?? "reminder"}`,
      mode: (m) => (m === "captions" ? "answers on screen only (captions mode)" : "spoken answers (voice mode)"),
    },
    when: (d, now) => formatWhen(d, now, "en"),
  },
};
