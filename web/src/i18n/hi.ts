import type { Strings } from "./types";
import { formatClock, formatDate, formatWhen } from "./format";

export const hi: Strings = {
  languageName: "हिंदी",
  tagline: "आप बोलो, फ़ोन समझे",
  chooseLanguage: "भाषा चुनें",
  skipToMain: "सीधे मुख्य हिस्से पर जाएँ",
  statusReady: "आवाज़ तैयार है",
  statusLimited: "सीमित",
  limitedReasonNoRecognition: "इस ब्राउज़र में आवाज़ पहचान नहीं है। नीचे लिखकर या बटन से काम करें। Chrome सबसे अच्छा चलता है।",
  limitedReasonNoVoice: "इस डिवाइस पर हिंदी आवाज़ नहीं मिली। जवाब स्क्रीन पर लिखे दिखेंगे।",
  fullVoice: "बोलकर और सुनकर दोनों काम करेगा",
  micLabel: "बोलने के लिए दबाएँ",
  micComing: "माइक अगले चरण में चालू होगा। अभी नीचे लिखें।",
  typeHere: "यहाँ लिखें",
  typePlaceholder: "जैसे: राहुल को कॉल लगाओ",
  send: "भेजें",
  quickActions: "जल्दी के काम",
  comingNext: "जल्द आ रहा है",
  actions: {
    call: "कॉल करें",
    whatsapp: "WhatsApp संदेश",
    reminder: "दवा की याद",
    time: "समय और तारीख़",
    youtube: "YouTube",
    search: "Google खोज",
  },
  footerHonesty: "SunoSaathi आपके फ़ोन के दूसरे ऐप्स नहीं चलाता। कॉल और WhatsApp आपकी पुष्टि के बाद खुलते हैं।",

  conversation: {
    title: "बातचीत",
    you: "आप",
    saathi: "सुनोसाथी",
    empty: "नीचे लिखें, जैसे “मेरे बेटे राहुल को कॉल लगाओ”।",
  },

  labels: { working: "चालू है", opensApp: "दूसरा ऐप खुलेगा", demoOnly: "सिर्फ़ डेमो" },

  confirm: {
    callTitle: (name) => `${name} को कॉल करें?`,
    callBody: "हाँ दबाने पर फ़ोन का डायलर खुलेगा।",
    demoNumber: "डेमो नंबर",
    yes: "हाँ",
    no: "नहीं",
    keysHint: "कीबोर्ड: Y = हाँ, N या Esc = नहीं",
  },

  replies: {
    callStarted: (name) => `${name} को कॉल शुरू कर रहा हूँ।`,
    cancelled: "ठीक है, कुछ नहीं किया।",
    whoToCall: "किसे कॉल करना है? नाम लिखें या नीचे चुनें।",
    didYouMean: (name) => `क्या आप ${name} को कॉल करना चाहते हैं? नीचे चुनें।`,
    notFound: (heard) => `“${heard}” नाम का संपर्क नहीं मिला।`,
    giveUpContact: "माफ़ कीजिए, यह नाम संपर्कों में नहीं मिला। कुछ नहीं किया।",
    nothingToConfirm: "अभी हाँ या ना कहने के लिए कुछ नहीं है।",
    timeNow: (d) => `अभी ${formatClock(d, "hi")} हैं।`,
    dateToday: (d) => `आज ${formatDate(d, "hi")} है।`,
    unknown: "माफ़ कीजिए, मैं समझा नहीं। ऐसे बोलिए:",
    examples: ["मेरे बेटे राहुल को कॉल लगाओ", "अभी कितना टाइम हुआ है?", "कल सुबह सात बजे दवा की याद दिलाना"],
    understood: (s) => `समझ गया: ${s}।`,
    nextStep: "यह काम अगले चरण में जुड़ेगा।",
    summary: {
      whatsappMessage: (name, msg) => `${name ?? "?"} को WhatsApp संदेश${msg ? ` — “${msg}”` : ""}`,
      openWhatsapp: "WhatsApp खोलना",
      youtube: (q) => (q ? `YouTube पर “${q}”` : "YouTube खोलना"),
      google: (q) => (q ? `Google पर “${q}” खोजना` : "Google खोज"),
      reminder: (when, what) => `${when ?? "?"} — ${what ?? "रिमाइंडर"}`,
      mode: (m) => (m === "captions" ? "सिर्फ़ स्क्रीन पर जवाब (कैप्शन मोड)" : "बोलकर जवाब (आवाज़ मोड)"),
    },
    when: (d, now) => formatWhen(d, now, "hi"),
  },
};
