import type { Strings } from "./types";
import { formatClock, formatDate, formatWhen } from "./format";

export const hinglish: Strings = {
  languageName: "Hinglish",
  tagline: "Aap bolo, phone samjhe",
  chooseLanguage: "Bhasha chuniye",
  skipToMain: "Seedhe mukhya hisse par jaiye",
  statusReady: "Awaaz taiyaar hai",
  statusLimited: "Limited",
  limitedReasonNoRecognition: "Is browser mein awaaz pehchaan nahi hai. Neeche likhiye ya button dabaiye. Chrome sabse achha chalta hai.",
  limitedReasonNoVoice: "Is device par Hindi awaaz nahi mili. Jawab screen par likhe dikhenge.",
  fullVoice: "Bolkar aur sunkar dono kaam karega",
  micLabel: "Bolne ke liye dabaiye",
  micComing: "Mic agle step mein chalu hoga. Abhi neeche likhiye.",
  typeHere: "Yahan likhiye",
  typePlaceholder: "Jaise: Rahul ko call lagao",
  send: "Bhejiye",
  quickActions: "Jaldi ke kaam",
  comingNext: "Jald aa raha hai",
  actions: {
    call: "Call karein",
    whatsapp: "WhatsApp message",
    reminder: "Dawa ki yaad",
    time: "Time aur date",
    youtube: "YouTube",
    search: "Google search",
  },
  footerHonesty: "SunoSaathi aapke phone ke doosre apps nahi chalata. Call aur WhatsApp aapki haan ke baad hi khulte hain.",

  conversation: {
    title: "Baatcheet",
    you: "Aap",
    saathi: "SunoSaathi",
    empty: "Neeche likhiye, jaise “Mere bete Rahul ko call lagao”.",
  },

  labels: { working: "Chalta hai", opensApp: "Doosra app khulega", demoOnly: "Sirf demo" },

  confirm: {
    callTitle: (name) => `${name} ko call karein?`,
    callBody: "Haan dabane par phone ka dialler khulega.",
    demoNumber: "Demo number",
    yes: "Haan",
    no: "Nahi",
    keysHint: "Keyboard: Y = Haan, N ya Esc = Nahi",
  },

  replies: {
    callStarted: (name) => `${name} ko call shuru kar raha hoon.`,
    cancelled: "Theek hai, kuch nahi kiya.",
    whoToCall: "Kisko call karna hai? Naam likhiye ya neeche chuniye.",
    didYouMean: (name) => `Kya aap ${name} ko call karna chahte hain? Neeche chuniye.`,
    notFound: (heard) => `“${heard}” naam ka contact nahi mila.`,
    giveUpContact: "Maaf kijiye, yeh naam contacts mein nahi mila. Kuch nahi kiya.",
    nothingToConfirm: "Abhi haan ya nahi kehne ke liye kuch nahi hai.",
    timeNow: (d) => `Abhi ${formatClock(d, "hinglish")} hain.`,
    dateToday: (d) => `Aaj ${formatDate(d, "hinglish")} hai.`,
    unknown: "Maaf kijiye, main samjha nahi. Aise boliye:",
    examples: ["Mere bete Rahul ko call lagao", "Abhi kitna time hua hai?", "Kal subah 7 baje dawa ki yaad dilana"],
    understood: (s) => `Samajh gaya: ${s}.`,
    nextStep: "Yeh kaam agle step mein judega.",
    summary: {
      whatsappMessage: (name, msg) => `${name ?? "?"} ko WhatsApp message${msg ? ` — “${msg}”` : ""}`,
      openWhatsapp: "WhatsApp kholna",
      youtube: (q) => (q ? `YouTube par “${q}”` : "YouTube kholna"),
      google: (q) => (q ? `Google par “${q}” search` : "Google search"),
      reminder: (when, what) => `${when ?? "?"} — ${what ?? "reminder"}`,
      mode: (m) => (m === "captions" ? "sirf screen par jawab (captions mode)" : "bolkar jawab (voice mode)"),
    },
    when: (d, now) => formatWhen(d, now, "hinglish"),
  },
};
