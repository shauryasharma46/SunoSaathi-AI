import { describe, it, expect } from "vitest";
import { parseCommand, validateIntent, CLARIFY_THRESHOLD, type ParseContext } from "..";
import { DEFAULT_CONTACTS } from "../../state/contacts";
import { transliterate } from "../transliterate";
import { keyOf, tokenize } from "../normalize";
import { parseTime } from "../time";

const NOW = new Date(2026, 10, 28, 15, 0, 0); // Sat 28 Nov 2026, 3 pm
const ctx: ParseContext = { contacts: DEFAULT_CONTACTS, now: NOW, uiLang: "hinglish" };
const parse = (text: string) => parseCommand(text, ctx);
const at = (dayOffset: number, h: number, m = 0) => new Date(2026, 10, 28 + dayOffset, h, m, 0);
const time = (text: string) => parseTime(tokenize(text), NOW)?.date ?? null;

describe("transliteration (matching keys)", () => {
  it.each([
    ["राहुल", "raahul"],
    ["बोलकर", "bolkar"],
    ["कितना", "kitnaa"],
    ["मौसम", "mausam"],
    ["पहुँच", "pahunch"],
    ["समझ", "samajh"],
    ["फ़ोन", "fon"],
  ])("%s -> %s", (deva, rom) => expect(transliterate(deva)).toBe(rom));

  it("Devanagari and Roman spellings share a key", () => {
    expect(keyOf("राहुल")).toBe(keyOf("Rahul"));
    expect(keyOf("Rahool")).toBe(keyOf("rahul"));
    expect(keyOf("दवा")).toBe(keyOf("dawa"));
    expect(keyOf("जवाब")).toBe(keyOf("jawab"));
  });
});

describe("contact names", () => {
  it.each(["Rahul ko call karo", "Rahool ko call karo", "राहुल को call लगाओ", "rahul ko कॉल karo", "RAHUL KO PHONE LAGAO"])("%s -> Rahul", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(meta.contactId).toBe("rahul");
    expect(result.confidence).toBeGreaterThanOrEqual(CLARIFY_THRESHOLD);
  });

  it("alias alone resolves: 'Mere bete ko call lagao'", () => {
    const { meta } = parse("Mere bete ko call lagao");
    expect(meta.contactId).toBe("rahul");
    expect(meta.contactMatch).toBe("alias");
  });

  it("near miss 'Rahil' is a guess to confirm, never a silent match", () => {
    const { meta, result } = parse("Rahil ko call karo");
    expect(meta.contactId).toBe("rahul");
    expect(meta.contactMatch).toBe("fuzzy");
    expect(result.confidence).toBeLessThan(CLARIFY_THRESHOLD);
    expect(meta.clarify).toBe("contact");
  });

  it.each([
    ["Shaurya ko call karo", "Shaurya"],
    ["Sunil ko call karo", "Sunil"],
    ["Sharad ko call karo", "Sharad"],
  ])("strict matching: '%s' matches nobody", (text, heard) => {
    const { result, meta } = parse(text);
    expect(meta.contactId).toBeNull();
    expect(meta.contactMatch).toBe("none");
    expect(result.contact).toBe(heard);
    expect(meta.clarify).toBe("contact");
  });

  it("unknown name keeps what was heard and asks", () => {
    const { result, meta } = parse("Rohit ko call karo");
    expect(result.intent).toBe("call");
    expect(result.contact).toBe("Rohit");
    expect(meta.contactId).toBeNull();
    expect(meta.clarify).toBe("contact");
  });

  it("call with no name asks who", () => {
    const { meta } = parse("call lagao");
    expect(meta.clarify).toBe("contact");
  });

  it.each(["Doctor Sharma ko phone karo", "Sharma ji ko call lagao", "डॉक्टर शर्मा को कॉल करो", "Call the doctor"])("%s -> Doctor Sharma", (text) => {
    expect(parse(text).meta.contactId).toBe("doctor-sharma");
  });

  it("Sunita in Devanagari", () => {
    expect(parse("सुनीता को फ़ोन करो").meta.contactId).toBe("sunita");
  });
});

describe("fillers are ignored", () => {
  it.each(["Arre zara Rahul ko call lagao na", "Rahul ji ko call lagao please", "अरे ज़रा राहुल को कॉल लगाओ ना"])("%s", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(meta.contactId).toBe("rahul");
  });
});

describe("Hinglish time parsing", () => {
  it.each<[string, Date]>([
    ["kal subah 7 baje", at(1, 7)],
    ["kal subah saat baje", at(1, 7)],
    ["कल सुबह ७ बजे", at(1, 7)],
    ["shaam 6 baje", at(0, 18)],
    ["aaj raat 9 baje", at(0, 21)],
    ["parso dopahar 2 baje", at(2, 14)],
    ["परसों शाम पाँच बजे", at(2, 17)],
    ["kal saade saat baje", at(1, 7, 30)],
    ["kal sava 8 baje", at(1, 8, 15)],
    ["kal paune 9 baje", at(1, 8, 45)],
    ["kal 7:30 baje", at(1, 7, 30)],
    ["tomorrow at 7 am", at(1, 7)],
    ["tomorrow at 7pm", at(1, 19)],
    ["kal dedh baje", at(1, 13, 30)],
    ["subah 8 baje", at(1, 8)], // 8 am already passed today -> tomorrow
    ["5 baje", at(0, 17)], // 3 pm now -> next 5 o'clock is 5 pm today
  ])("%s", (text, expected) => {
    expect(time(text)).toEqual(expected);
  });

  it("relative times", () => {
    expect(time("10 minute baad")).toEqual(new Date(NOW.getTime() + 10 * 60_000));
    expect(time("in 2 hours")).toEqual(new Date(NOW.getTime() + 2 * 3_600_000));
  });

  it("no hour means no time (the assistant asks instead of guessing)", () => {
    expect(time("kal subah")).toBeNull();
    const { result, meta } = parse("Kal dawa ki yaad dilana");
    expect(result.intent).toBe("set_reminder");
    expect(meta.clarify).toBe("time");
  });

  it("Devanagari digits in a full reminder", () => {
    const { result } = parse("कल सुबह ७ बजे दवा की याद दिलाना");
    expect(result.time).toBe(at(1, 7).toISOString());
    expect(result.message).toBe("दवा");
  });

  it("a reminder that mentions calling stays a reminder", () => {
    const { result } = parse("Shaam 6 baje Rahul ko call karne ki yaad dilana");
    expect(result.intent).toBe("set_reminder");
    expect(result.time).toBe(at(0, 18).toISOString());
  });
});

describe("message words never trigger other intents", () => {
  it("'call' inside the message stays message text", () => {
    const { result } = parse("Sunita ko message bhejo ki main baad mein call karunga");
    expect(result.intent).toBe("whatsapp_message");
    expect(result.contact).toBe("Sunita");
    expect(result.message).toBe("main baad mein call karunga");
  });

  it("message with no content asks for it", () => {
    const { result, meta } = parse("Rahul ko message bhejo");
    expect(result.intent).toBe("whatsapp_message");
    expect(meta.clarify).toBe("message");
  });

  it("'Rahul ko WhatsApp karo ki ...' is a message", () => {
    expect(parse("Rahul ko WhatsApp karo ki main aa raha hoon").result.intent).toBe("whatsapp_message");
  });
});

describe("yes / no / unknown", () => {
  it.each(["haan", "Haan ji", "ji haan", "हाँ", "yes", "theek hai", "ok"])("yes: %s", (t) => expect(parse(t).result.intent).toBe("confirm_yes"));
  it.each(["nahi", "नहीं", "no", "cancel", "nahi rehne do", "mat karo"])("no: %s", (t) => expect(parse(t).result.intent).toBe("confirm_no"));
  it.each(["", "   ", "asdf qwerty", "मुझे भूख लगी है", "Rahul"])("unknown: '%s'", (t) => {
    const { result } = parse(t);
    expect(result.intent).toBe("unknown");
    expect(result.confidence).toBe(0);
  });

  it("YouTube without a query just opens YouTube", () => {
    const { result } = parse("YouTube kholo");
    expect(result.intent).toBe("open_youtube");
    expect(result.query).toBeNull();
  });

  it("'Google kholo' opens Google; 'search karo' alone asks what to search", () => {
    expect(parse("Google kholo").result).toMatchObject({ intent: "open_site", query: "google" });
    expect(parse("search karo").meta.clarify).toBe("query");
  });

  it("voice mode back on", () => {
    const { result } = parse("Bolkar jawab do");
    expect(result.intent).toBe("change_mode");
    expect(result.query).toBe("voice");
  });

  it("input is capped at 300 characters", () => {
    const { result } = parse("Rahul ko message bhejo ki " + "a".repeat(500));
    expect(result.message!.length).toBeLessThanOrEqual(300);
  });
});

describe("schema", () => {
  const valid = { intent: "call", contact: "Rahul", message: null, time: null, query: null, language: "hinglish", confidence: 0.9 };

  it("accepts a valid result", () => expect(validateIntent(valid).ok).toBe(true));
  it("rejects unknown intents", () => expect(validateIntent({ ...valid, intent: "send_money" }).ok).toBe(false));
  it("rejects unknown fields", () => expect(validateIntent({ ...valid, phone: "+91..." }).ok).toBe(false));
  it("rejects missing fields", () => {
    const { query: _q, ...rest } = valid;
    expect(validateIntent(rest).ok).toBe(false);
  });
  it("rejects languages outside the three", () => expect(validateIntent({ ...valid, language: "ta" }).ok).toBe(false));
  it("rejects confidence out of range", () => expect(validateIntent({ ...valid, confidence: 1.5 }).ok).toBe(false));
  it("rejects a non-ISO time", () => expect(validateIntent({ ...valid, time: "kal subah" }).ok).toBe(false));
  it("rejects non-objects", () => expect(validateIntent("call Rahul").ok).toBe(false));
});
