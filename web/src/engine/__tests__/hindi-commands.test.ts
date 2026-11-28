import { describe, it, expect } from "vitest";
import { parseCommand, type ParseContext } from "..";
import { DEFAULT_CONTACTS } from "../../state/contacts";
import { youtubeUrl } from "../../actions/links";

const ctx: ParseContext = { contacts: DEFAULT_CONTACTS, now: new Date(2026, 10, 28, 15, 0), uiLang: "hi" };
const parse = (t: string) => parseCommand(t, ctx);

type Row = { lang: "hi" | "hinglish" | "en"; text: string };
const rows = (hi: string[], hinglish: string[], en: string[]): Row[] => [
  ...hi.map((text) => ({ lang: "hi" as const, text })),
  ...hinglish.map((text) => ({ lang: "hinglish" as const, text })),
  ...en.map((text) => ({ lang: "en" as const, text })),
];

const table = (name: string, data: Row[], expected: Record<string, unknown>) =>
  describe(name, () => {
    it.each(data)("[$lang] $text", ({ text }) => {
      expect(parse(text).result).toMatchObject(expected);
    });
  });

table(
  "Reels",
  rows(
    ["रील खोलो", "रील्स खोलो", "रीलें खोलो", "रील्स दिखाओ", "रीलें दिखाइए", "इंस्टाग्राम रील्स खोलिए", "रील्स खोल दो", "रील्ज़ खोलो"],
    ["reel kholo", "reels kholo", "reelein kholo", "reels dikhao", "insta reels khol do", "Instagram reels chalao"],
    ["open reels", "show me reels", "open Instagram reels"],
  ),
  { intent: "open_site", query: "reels" },
);

table(
  "Shorts",
  rows(
    ["शॉर्ट्स खोलो", "शार्ट्स खोलो", "शॉर्ट्स चलाओ", "यूट्यूब शॉर्ट्स खोलिए", "शॉर्ट्स दिखाओ", "शॉर्टस खोल दो"],
    ["shorts kholo", "shorts chalao", "YouTube shorts kholo", "shorts dikhao", "shots kholo"],
    ["open shorts", "open YouTube Shorts", "play shorts"],
  ),
  { intent: "open_site", query: "shorts" },
);

table(
  "Instagram",
  rows(
    ["इंस्टा खोलो", "इंस्टाग्राम खोलो", "इन्स्टाग्राम खोलिए", "इंस्टा ग्राम खोलो", "इंस्टाग्राम खोल दो"],
    ["insta kholo", "Instagram kholo", "insta gram kholo", "instagram khol do"],
    ["open Instagram", "open insta"],
  ),
  { intent: "open_site", query: "instagram" },
);

table(
  "WhatsApp",
  rows(
    ["व्हाट्सऐप खोलो", "व्हाट्सएप खोलो", "वॉट्सऐप खोलो", "वाट्सएप खोलिए", "व्हाट्स ऐप खोलो", "व्हाट्सएप खोल दो"],
    ["WhatsApp kholo", "whatsapp kholiye", "whats app kholo", "watsapp kholo", "whatsaap khol do"],
    ["open WhatsApp", "open whats app"],
  ),
  { intent: "open_whatsapp", query: null },
);

table(
  "WhatsApp status",
  rows(
    ["व्हाट्सऐप स्टेटस खोलो", "व्हाट्सएप स्टेटस दिखाओ", "स्टेटस दिखाओ", "वॉट्सऐप स्टेटस खोलिए"],
    ["WhatsApp status kholo", "whatsapp status dikhao", "status dikhao", "whats app status kholo"],
    ["open WhatsApp status", "show WhatsApp status"],
  ),
  { intent: "open_whatsapp", query: "status" },
);

table(
  "YouTube home",
  rows(["यूट्यूब खोलो", "यू ट्यूब खोलो", "यूट्यूब खोलिए", "यूट्यूब खोल दो"], ["YouTube kholo", "you tube kholo", "youtube chalao"], ["open YouTube"]),
  { intent: "open_youtube", query: null },
);

table(
  "Google",
  rows(["गूगल खोलो", "गूगल खोलिए", "गुगल खोलो"], ["Google kholo", "google khol do"], ["open Google"]),
  { intent: "open_site", query: "google" },
);

describe("Call by voice", () => {
  it.each(
    rows(
      ["राहुल को कॉल लगाओ", "राहुल को फोन लगाओ", "राहुल को फ़ोन करो", "राहुल को फोन मिलाओ", "राहुल को कॉल करो"],
      ["Rahul ko call lagao", "Rahul ko phone lagao", "Rahul ko phone milao", "राहुल को call करो"],
      ["call Rahul", "phone Rahul"],
    ),
  )("[$lang] $text", ({ text }) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(meta.contactId).toBe("rahul");
  });
});

describe("Hindi YouTube searches keep the words and encode Unicode correctly", () => {
  it.each([
    ["किशोर कुमार का गाना यूट्यूब पर लगाओ", "किशोर कुमार का गाना"],
    ["यूट्यूब पर हनुमान चालीसा चलाओ", "हनुमान चालीसा"],
    ["भजन यूट्यूब पे चलाओ", "भजन"],
    ["यूट्यूब पर खाना बनाने का वीडियो दिखाओ", "खाना बनाने का वीडियो"],
    ["हनुमान चालीसा बजाओ", "हनुमान चालीसा"],
    ["Kishore Kumar ke gaane chalao", "Kishore Kumar ke gaane"],
    ["Hanuman Chalisa sunao", "Hanuman Chalisa"],
    ["play Lata Mangeshkar songs", "Lata Mangeshkar songs"],
  ])("%s -> %s", (text, query) => {
    const { result } = parse(text);
    expect(result.intent).toBe("open_youtube");
    expect(result.query).toBe(query);
    const url = youtubeUrl(result.query);
    expect(decodeURIComponent(url.split("search_query=")[1])).toBe(query);
    expect(url).not.toMatch(/[^\x00-\x7F]/); // fully percent-encoded
  });
});

describe("other bottom-bar tasks by voice", () => {
  it.each(["रिमाइंडर लगाओ", "reminder lagao", "set a reminder"])("reminder: %s asks when", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("set_reminder");
    expect(meta.clarify).toBe("time");
  });

  it.each(["इमरजेंसी", "emergency", "112 पर कॉल करो", "पुलिस बुलाओ", "एम्बुलेंस बुलाओ"])("emergency: %s", (text) => {
    expect(parse(text).result.intent).toBe("emergency_call");
  });

  it.each(["कॉल", "call", "फोन लगाओ"])("call with no name asks who: %s", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(meta.clarify).toBe("contact");
  });
});

describe("no false triggers from the new verbs", () => {
  it.each(["खोल दो", "khol do", "kholo"])("'%s' alone is never a call", (text) => {
    expect(parse(text).result.intent).not.toBe("call");
  });

  it.each([
    ["Rahul ko phone lagao", "call"],
    ["kal subah 7 baje alarm lagao", "set_reminder"],
    ["brightness kam karo", "set_brightness"],
    ["mere reminders dikhao", "list_reminders"],
  ])("%s stays %s", (text, intent) => {
    expect(parse(text).result.intent).toBe(intent);
  });
});
