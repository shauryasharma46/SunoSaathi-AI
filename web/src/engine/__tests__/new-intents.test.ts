import { describe, it, expect } from "vitest";
import { parseCommand, parsePhoneText, formatPhone, type ParseContext } from "..";
import { DEFAULT_CONTACTS } from "../../state/contacts";

const NOW = new Date(2026, 10, 28, 15, 0, 0);
const ctx: ParseContext = { contacts: DEFAULT_CONTACTS, now: NOW, uiLang: "hinglish" };
const parse = (text: string) => parseCommand(text, ctx);

/** Each row: Hinglish, Hindi (Devanagari), English — and extra variants where useful. */
const each = (name: string, phrases: string[], check: (o: ReturnType<typeof parse>) => void) =>
  describe(name, () => it.each(phrases)("%s", (p) => check(parse(p))));

each("SMS with content", [
  "Rahul ko SMS bhejo ki main late hoon",
  "राहुल को एसएमएस भेजो कि मैं लेट हूँ",
  "Send an SMS to Rahul that I am late",
], ({ result, meta }) => {
  expect(result.intent).toBe("send_sms");
  expect(meta.contactId).toBe("rahul");
  expect(result.message).toMatch(/late|लेट/);
});

each("Emergency 112", [
  "Emergency call karo",
  "112 par call karo",
  "Police bulao",
  "इमरजेंसी कॉल करो",
  "पुलिस को बुलाओ",
  "Call 112",
  "Call an ambulance",
], ({ result }) => {
  expect(result.intent).toBe("emergency_call");
  expect(result.contact).toBe("112");
});

each("Instagram", ["Insta kholo", "Instagram kholo", "इंस्टा खोलो", "इंस्टाग्राम खोलो", "Open Instagram"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "instagram" });
});

each("Reels", ["Reel kholo", "reels kholo", "Instagram reels kholo", "रील्स खोलो", "रील खोलो", "Open reels"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "reels" });
});

each("YouTube home", ["YouTube kholo", "यूट्यूब खोलो", "Open YouTube"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_youtube", query: null });
});

each("Shorts", ["Shorts kholo", "YouTube shorts kholo", "शॉर्ट्स खोलो", "Open YouTube Shorts"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "shorts" });
});

each("YouTube search", [
  "Kishore Kumar ke gaane YouTube par lagao",
  "यूट्यूब पर किशोर कुमार के गाने चलाओ",
  "Play Kishore Kumar songs on YouTube",
], ({ result }) => {
  expect(result.intent).toBe("open_youtube");
  expect(result.query).toMatch(/Kishore Kumar|किशोर कुमार/);
});

each("WhatsApp status", ["WhatsApp status kholo", "व्हाट्सऐप स्टेटस खोलो", "Open WhatsApp status"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_whatsapp", query: "status" });
});

each("WhatsApp Web", ["WhatsApp web kholo", "व्हाट्सऐप वेब खोलो", "Open WhatsApp Web"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "whatsapp_web" });
});

each("Gmail", ["Gmail kholo", "जीमेल खोलो", "Open Gmail"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "gmail" });
});

each("Unknown site falls back by name", ["Wikipedia kholo", "विकिपीडिया खोलो", "Open Wikipedia"], ({ result, meta }) => {
  expect(result.intent).toBe("open_site");
  expect(meta.site).toBeNull();
  expect(result.query).toMatch(/Wikipedia|विकिपीडिया/);
});

each("Google search for any query", [
  "Google par sabse achha mobile search karo",
  "गूगल पर सबसे अच्छा मोबाइल सर्च करो",
  "Search best mobile phone on Google",
], ({ result }) => {
  expect(result.intent).toBe("google_search");
  expect(result.query).toMatch(/mobile|मोबाइल/);
});

each("Maps directions", [
  "Gwalior station ka raasta",
  "Gwalior station ka rasta batao",
  "ग्वालियर स्टेशन का रास्ता",
  "Directions to Gwalior station",
  "Gwalior station kaise jaayein",
], ({ result }) => {
  expect(result.intent).toBe("maps_directions");
  expect(result.query).toMatch(/^(Gwalior station|ग्वालियर स्टेशन)$/);
});

each("Maps home", ["Maps kholo", "मैप्स खोलो", "Open maps"], ({ result }) => {
  expect(result).toMatchObject({ intent: "open_site", query: "maps" });
});

each("Brightness down", ["Brightness kam karo", "ब्राइटनेस कम करो", "Reduce the brightness", "Screen dim karo", "Roshni kam karo"], ({ result }) => {
  expect(result).toMatchObject({ intent: "set_brightness", query: "down" });
});

each("Brightness up", ["Brightness badhao", "ब्राइटनेस बढ़ाओ", "Increase brightness", "रोशनी बढ़ाओ"], ({ result }) => {
  expect(result).toMatchObject({ intent: "set_brightness", query: "up" });
});

each("List reminders", ["Mere reminders dikhao", "Kaun kaun se reminder hain?", "मेरे रिमाइंडर दिखाओ", "What are my reminders?"], ({ result }) => {
  expect(result.intent).toBe("list_reminders");
});

each("What can you do", ["Tum kya kar sakte ho?", "आप क्या कर सकते हैं?", "What can you do?", "help"], ({ result }) => {
  expect(result.intent).toBe("help");
});

each("Day of the week", ["Aaj kaunsa din hai?", "आज कौन सा दिन है?", "What day is it today?"], ({ result }) => {
  expect(result.intent).toBe("ask_date");
});

each("General questions become a search, never an invented answer", [
  "Aaj ka mausam kaisa hai?",
  "आज की ताज़ा खबर क्या है?",
  "Who is the prime minister of India?",
  "aaj mausam achha hai",
], ({ result, meta }) => {
  expect(result.intent).toBe("google_search");
  expect(meta.source).toBe("question");
  expect(result.query).toBeTruthy();
});

describe("phone numbers", () => {
  it.each([
    ["9876543210 par call karo"],
    ["९८७६५४३२१० पर कॉल करो"],
    ["Call 98765 43210"],
    ["+91 98765-43210 ko phone lagao"],
  ])("call by number: %s", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(meta.phone).toBe("+919876543210");
    expect(result.contact).toBe("+91 98765 43210");
  });

  it.each([
    ["9876543210", "+919876543210"],
    ["098765 43210", "+919876543210"],
    ["+91-98765-43210", "+919876543210"],
    ["nau aath saat chhe paanch chaar teen do ek zero", "+919876543210"],
    ["नौ आठ सात छह पाँच चार तीन दो एक शून्य", "+919876543210"],
    ["nine eight seven six five four three two one zero", "+919876543210"],
    ["1234567890", null],
    ["98765", null],
    ["98765432101", null],
  ])("parse %s", (text, expected) => {
    expect(parsePhoneText(text)).toBe(expected);
  });

  it("formats for display", () => expect(formatPhone("+919876543210")).toBe("+91 98765 43210"));

  it("WhatsApp to a number", () => {
    const { result, meta } = parse("9876543210 par WhatsApp message bhejo ki main aa raha hoon");
    expect(result.intent).toBe("whatsapp_message");
    expect(meta.phone).toBe("+919876543210");
    expect(result.message).toBe("main aa raha hoon");
  });
});

describe("no dangerous near-misses", () => {
  it.each(["Rasta batao", "Time batao", "Kahani batao"])("'%s' is never an emergency", (text) => {
    expect(parse(text).result.intent).not.toBe("emergency_call");
  });
});

describe("site words are never names", () => {
  it("'Insta kholo' does not try to call anyone", () => {
    expect(parse("Insta kholo").meta.contactId).toBeNull();
  });
});
