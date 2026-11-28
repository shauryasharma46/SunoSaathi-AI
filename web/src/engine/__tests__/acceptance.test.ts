import { describe, it, expect } from "vitest";
import { parseCommand, type ParseContext } from "..";
import { DEFAULT_CONTACTS } from "../../state/contacts";
import type { Lang } from "../../i18n/types";

// Saturday 28 Nov 2026, 15:00 local time.
const NOW = new Date(2026, 10, 28, 15, 0, 0);
const ctx = (uiLang: Lang = "hinglish"): ParseContext => ({ contacts: DEFAULT_CONTACTS, now: NOW, uiLang });
const parse = (text: string, lang?: Lang) => parseCommand(text, ctx(lang));

const tomorrowAt = (h: number, m = 0) => new Date(2026, 10, 29, h, m, 0).toISOString();

type Row = [label: string, hinglish: string, hindi: string, english: string];

describe("Acceptance 1 — call Rahul (flagship)", () => {
  const phrases: Row = ["1", "Mere bete Rahul ko call lagao", "मेरे बेटे राहुल को कॉल लगाओ", "Call my son Rahul"];
  it.each(phrases.slice(1))("%s", (text) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("call");
    expect(result.contact).toBe("Rahul");
    expect(meta.contactId).toBe("rahul");
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    expect(meta.clarify).toBeNull();
  });
});

describe("Acceptance 2 — WhatsApp message with content", () => {
  it.each([
    ["Rahul ko message bhejo ki main ghar pahunch gaya hoon", "main ghar pahunch gaya hoon"],
    ["राहुल को मैसेज भेजो कि मैं घर पहुँच गया हूँ", "मैं घर पहुँच गया हूँ"],
    ["Send a message to Rahul that I have reached home", "I have reached home"],
  ])("%s", (text, message) => {
    const { result, meta } = parse(text);
    expect(result.intent).toBe("whatsapp_message");
    expect(result.contact).toBe("Rahul");
    expect(meta.contactId).toBe("rahul");
    expect(result.message).toBe(message);
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });
});

describe("Acceptance 3 — open WhatsApp", () => {
  it.each(["WhatsApp kholo", "व्हाट्सऐप खोलो", "Open WhatsApp"])("%s", (text) => {
    const { result } = parse(text);
    expect(result.intent).toBe("open_whatsapp");
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });
});

describe("Acceptance 4 — YouTube", () => {
  it.each([
    ["YouTube par Hanuman Chalisa chalao", "Hanuman Chalisa"],
    ["यूट्यूब पर हनुमान चालीसा चलाओ", "हनुमान चालीसा"],
    ["Play Hanuman Chalisa on YouTube", "Hanuman Chalisa"],
  ])("%s", (text, query) => {
    const { result } = parse(text);
    expect(result.intent).toBe("open_youtube");
    expect(result.query).toBe(query);
  });
});

describe("Acceptance 5 — medicine reminder tomorrow 7 am", () => {
  it.each([
    ["Kal subah 7 baje dawa ki yaad dilana", "dawa"],
    ["कल सुबह सात बजे दवा की याद दिलाना", "दवा"],
    ["Remind me to take medicine tomorrow at 7 am", "take medicine"],
  ])("%s", (text, subject) => {
    const { result } = parse(text);
    expect(result.intent).toBe("set_reminder");
    expect(result.time).toBe(tomorrowAt(7));
    expect(result.message).toBe(subject);
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });
});

describe("Acceptance 6 — time and date", () => {
  it.each(["Abhi kitna time hua hai?", "अभी कितना टाइम हुआ है?", "What time is it now?", "अभी कितने बजे हैं?"])("time: %s", (text) => {
    expect(parse(text).result.intent).toBe("ask_time");
  });
  it.each(["Aaj ka din kya hai?", "आज का दिन क्या है?", "What day is it today?", "Aaj kya date hai?"])("date: %s", (text) => {
    expect(parse(text).result.intent).toBe("ask_date");
  });
});

describe("Acceptance 7 — Google search", () => {
  it.each([
    ["Google par weather search karo", "weather"],
    ["गूगल पर मौसम सर्च करो", "मौसम"],
    ["Search weather on Google", "weather"],
  ])("%s", (text, query) => {
    const { result } = parse(text);
    expect(result.intent).toBe("google_search");
    expect(result.query).toBe(query);
  });
});

describe("Acceptance 8 — switch to captions-only", () => {
  it.each(["Mujhe bolkar nahi, screen par jawab do", "मुझे बोलकर नहीं, स्क्रीन पर जवाब दो", "Don't speak, show the answer on screen"])(
    "%s",
    (text) => {
      const { result } = parse(text);
      expect(result.intent).toBe("change_mode");
      expect(result.query).toBe("captions");
    },
  );
});

describe("Language detection", () => {
  it.each([
    ["Mere bete Rahul ko call lagao", "hinglish"],
    ["मेरे बेटे राहुल को कॉल लगाओ", "hi"],
    ["Call my son Rahul", "en"],
    ["WhatsApp kholo", "hinglish"],
  ] as const)("%s -> %s", (text, lang) => {
    expect(parse(text, "en").result.language).toBe(lang);
  });
});
