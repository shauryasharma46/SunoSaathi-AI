import { keyOf, levenshtein } from "./normalize";

/**
 * Concept lexicon. Every variant (Roman or Devanagari) goes through the same
 * key pipeline as user input, so "व्हाट्सऐप" and "WhatsApp" meet in key space.
 */
export type Concept =
  | "CALL" | "MESSAGE" | "SMS" | "SEND" | "WHATSAPP" | "STATUS" | "WEB" | "OPEN" | "YOUTUBE" | "SPOTIFY" | "PLAY"
  | "GOOGLE" | "SEARCH" | "MAPS" | "GO" | "REMIND" | "LIST" | "TIME_WORD" | "DAY_WORD" | "QUESTION" | "WH"
  | "NOW" | "TODAY" | "YES" | "NO" | "NEG" | "SPEAK" | "SCREEN" | "ANSWER" | "ONLY"
  | "EMERGENCY" | "BRIGHTNESS" | "DIM" | "UP" | "DOWN" | "HELP" | "CAN" | "INFO" | "NUMBER" | "SAVE";

const LEXICON: Record<Concept, string[]> = {
  CALL: ["call", "kol", "caal", "कॉल", "काल", "कोल", "phone", "fone", "फ़ोन", "फोन", "dial", "ring", "milao", "मिलाओ", "मिला"],
  MESSAGE: ["message", "msg", "massage", "mesej", "messej", "मैसेज", "मेसेज", "मेसेज़", "संदेश", "sandesh"],
  SMS: ["sms", "एसएमएस", "textmessage"],
  SEND: ["bhejo", "bhej", "bhejna", "bhejiye", "bhejdo", "send", "भेजो", "भेज", "भेजना", "भेजिए", "भेजिये", "bolo", "batao", "bata", "tell", "बोलो", "बताओ", "बता"],
  WHATSAPP: [
    "whatsapp", "watsapp", "whatsap", "watsap", "vatsap", "whatsaap", "watsaap",
    "व्हाट्सऐप", "व्हाट्सएप", "वॉट्सऐप", "वॉट्सएप", "वाट्सएप", "वाट्सऐप", "व्हाट्सअप", "व्हाट्सप्प", "व्हाट्सएप्प", "व्हाटसएप", "वाट्सअप",
  ],
  STATUS: ["status", "stetas", "स्टेटस", "स्टेट्स", "स्टैटस"],
  WEB: ["web", "वेब"],
  OPEN: [
    "kholo", "khol", "kholiye", "kholen", "kholdo", "open", "kholna", "chalu", "start", "launch",
    "खोलो", "खोल", "खोलिए", "खोलिये", "खोलें", "खोलना", "चालू",
  ],
  YOUTUBE: ["youtube", "yutub", "utube", "यूट्यूब", "यूटूब", "यूटयूब", "युट्यूब", "यूट्यूब"],
  SPOTIFY: ["spotify", "spotifai", "spotifi", "स्पॉटिफाई", "स्पोटिफाई", "स्पॉटीफाई", "स्पोटीफाई"],
  PLAY: [
    "chalao", "chala", "chalaiye", "play", "sunao", "suna", "bajao", "baja", "lagao", "laga", "dikhao", "dikha",
    "चलाओ", "चला", "चलाइए", "चलाइये", "सुनाओ", "सुना", "बजाओ", "बजा", "लगाओ", "लगा", "दिखाओ", "दिखा", "दिखाइए",
  ],
  GOOGLE: ["google", "gugal", "googal", "gogal", "गूगल", "गुगल"],
  SEARCH: ["search", "sarch", "serch", "सर्च", "khojo", "khoj", "खोजो", "खोज", "dhundo", "dhoondho", "dhundho", "ढूंढो", "ढूँढो", "find", "lookup"],
  MAPS: ["raasta", "rasta", "rastaa", "रास्ता", "route", "directions", "direction", "map", "maps", "naksha", "नक्शा", "navigate", "navigation", "मैप", "मैप्स"],
  GO: ["jaun", "jaaun", "jau", "jayein", "jaayein", "jaye", "jaaye", "pahunchu", "जाऊं", "जाऊँ", "जाएं", "जाएँ", "जाए", "पहुंचूं"],
  REMIND: ["yaad", "याद", "remind", "reminder", "reminders", "rimaindar", "रिमाइंडर", "रिमाइंडर्स", "alarm", "अलार्म"],
  LIST: ["list", "saare", "sare", "sab", "सारे", "सब", "all", "kaunse", "कौनसे", "konse"],
  TIME_WORD: ["time", "taim", "टाइम", "samay", "समय", "baje", "बजे", "bajaa", "बजा", "clock", "ghadi"],
  DAY_WORD: ["din", "दिन", "day", "date", "tarikh", "tareekh", "तारीख", "तारीख़", "vaar", "वार"],
  QUESTION: ["kitna", "kitne", "kitni", "kya", "kaun", "kaunsa", "konsa", "what", "whats", "which", "कितना", "कितने", "कितनी", "क्या", "कौन", "कौनसा", "batao", "bataiye", "बताओ", "बताइए", "tell"],
  WH: ["kaise", "kaisa", "kaisi", "kyun", "kyon", "kab", "kahan", "who", "how", "why", "when", "where", "कैसे", "कैसा", "कैसी", "क्यों", "कब", "कहाँ", "कहां"],
  NOW: ["abhi", "अभी", "now", "current"],
  TODAY: ["aaj", "आज", "today"],
  YES: ["haan", "han", "ha", "haa", "yes", "yeah", "yep", "ok", "okay", "theek", "thik", "हाँ", "हां", "हा", "ठीक", "sahi", "सही", "confirm", "bilkul", "बिल्कुल"],
  NO: ["nahi", "nahin", "nai", "nhi", "no", "nope", "cancel", "mat", "रहने", "rehne", "rahne", "नहीं", "नही", "मत", "stop", "ruko", "रुको"],
  NEG: ["nahi", "nahin", "nhi", "no", "not", "dont", "mat", "band", "off", "without", "नहीं", "नही", "मत", "बंद", "bina", "बिना"],
  SPEAK: ["bolkar", "bolke", "bolakar", "speak", "speaking", "voice", "awaaz", "awaz", "aawaz", "आवाज़", "आवाज", "बोलकर", "बोलके", "audio", "sunakar", "सुनाकर", "talk"],
  SCREEN: ["screen", "skrin", "स्क्रीन", "likhkar", "likh", "लिखकर", "text", "caption", "captions", "कैप्शन", "subtitle"],
  ANSWER: ["jawab", "javab", "जवाब", "answer", "reply", "show", "dikhao", "दिखाओ", "display"],
  ONLY: ["only", "sirf", "सिर्फ", "keval", "केवल", "bas"],
  EMERGENCY: ["emergency", "imarjensi", "इमरजेंसी", "एमरजेंसी", "aapatkal", "आपातकाल", "police", "पुलिस", "ambulance", "एम्बुलेंस", "एंबुलेंस", "bachao", "बचाओ", "112"],
  BRIGHTNESS: ["brightness", "briteness", "ब्राइटनेस", "roshni", "रोशनी", "ujala", "उजाला"],
  DIM: ["dim", "डिम"],
  UP: ["badhao", "barhao", "badhaiye", "बढ़ाओ", "बढ़ाइए", "बढाओ", "zyada", "jyada", "ज़्यादा", "ज्यादा", "increase", "high", "higher", "raise", "tez", "तेज़", "तेज", "up", "full"],
  DOWN: ["kam", "कम", "low", "lower", "decrease", "reduce", "ghatao", "घटाओ", "dim", "halki", "हल्की", "down", "dark"],
  HELP: ["help", "madad", "मदद", "sahayata", "सहायता"],
  CAN: ["sakte", "sakti", "sakta", "सकते", "सकती", "सकता", "can"],
  INFO: ["weather", "mausam", "मौसम", "news", "khabar", "khabrein", "खबर", "ख़बर", "samachar", "समाचार", "score", "cricket", "price", "bhav", "भाव"],
  NUMBER: ["number", "nambar", "नंबर"],
  SAVE: ["save", "sev", "seve", "सेव", "सेव़", "store", "jodo", "jod", "jodiye", "जोड़ो", "जोड़", "जोड़िए", "जोडो", "add"],
};

interface Entry {
  key: string;
  concept: Concept;
}

const ENTRIES: Entry[] = (Object.keys(LEXICON) as Concept[]).flatMap((concept) =>
  LEXICON[concept].map((variant) => ({ key: keyOf(variant), concept })),
);

const EXACT = new Map<string, Set<Concept>>();
for (const e of ENTRIES) {
  if (!EXACT.has(e.key)) EXACT.set(e.key, new Set());
  EXACT.get(e.key)!.add(e.concept);
}

/**
 * Spelling tolerance only for long brand-like words where a typo is harmless.
 * Never for EMERGENCY, CALL, YES/NO and friends: "batao" must not become "bachao".
 */
const FUZZY_OK = new Set<Concept>(["WHATSAPP", "MESSAGE", "YOUTUBE", "SPOTIFY", "GOOGLE", "BRIGHTNESS", "REMIND", "SEARCH", "STATUS"]);

/** Exact key match, plus edit distance 1 for keys of 5+ characters (catches "watsep", "messeg"). */
export function conceptsFor(key: string): Set<Concept> {
  const found = new Set(EXACT.get(key) ?? []);
  if (key.length >= 5 && !/^\d+$/.test(key)) {
    for (const e of ENTRIES) {
      if (FUZZY_OK.has(e.concept) && e.key.length >= 5 && !found.has(e.concept) && levenshtein(key, e.key) <= 1) found.add(e.concept);
    }
  }
  return found;
}

/** Grammatical glue: ignored when extracting names, subjects, queries and destinations. */
const STOP_WORDS = [
  "par", "pe", "per", "पर", "पे", "on", "in", "at", "mein", "me", "mai", "में", "se", "से", "tak", "तक",
  "karo", "kar", "karna", "kariye", "kijiye", "करो", "कर", "करना", "कीजिए", "करिए", "do", "दो", "dena", "देना",
  "the", "a", "an", "for", "to", "of", "about", "my", "is", "it", "its", "and", "with", "are", "please", "us",
  "ko", "को", "mujhe", "मुझे", "mera", "meri", "mere", "मेरा", "मेरी", "मेरे", "liye", "लिए",
  "ka", "ki", "ke", "का", "की", "के", "hai", "है", "hain", "हैं", "dilana", "दिलाना", "dilao", "दिलाओ",
  "dila", "dilaiye", "दिलाइए", "set", "ek", "एक", "wala", "wali", "वाला", "वाली", "kuch", "कुछ", "hoga", "होगा",
];
export const STOP_KEYS = new Set(STOP_WORDS.map(keyOf));

/** Separators that introduce message content: "...bhejo ki <message>" / "...that <message>". */
export const SPLIT_KEYS = new Set(["ki", "कि", "that", "saying"].map(keyOf));

/** Words that point at a recipient: "Rahul ko", "to Rahul". */
export const RECIPIENT_KEYS = new Set(["ko", "को", "to"].map(keyOf));
