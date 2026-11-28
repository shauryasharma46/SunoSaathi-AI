import { describe, it, expect } from "vitest";
import { parseCommand } from "../engine";
import { STRINGS, LANGUAGES, type Lang } from "../i18n";
import { DEFAULT_CONTACTS } from "../state/contacts";
import { answer, handoff, plan, type PlanContext, type Task } from "./planner";

const ctx = (lang: Lang, mobile = false): PlanContext => ({
  t: STRINGS[lang],
  lang,
  contacts: DEFAULT_CONTACTS,
  now: new Date(2026, 10, 28, 15, 0),
  mobile,
  reminders: [],
});
const planFor = (text: string, lang: Lang, mobile = false) => {
  const c = ctx(lang, mobile);
  return plan(parseCommand(text, { contacts: c.contacts, now: c.now, uiLang: lang }), c);
};

const rahul = { name: "Rahul", phone: "+919800000001", contactId: "rahul" };

describe("hand-offs say what actually happened, in every language", () => {
  it.each(LANGUAGES)("%s", (lang) => {
    const t = STRINGS[lang];
    expect(handoff({ type: "call", to: rahul }, t)).toEqual({ url: "tel:+919800000001", status: t.result.dialler("Rahul"), saveOffer: undefined });
    expect(handoff({ type: "whatsapp", to: rahul, message: "hi" }, t)?.status).toBe(t.result.whatsappSend);
    expect(handoff({ type: "sms", to: rahul, message: "hi" }, t)?.url).toBe("sms:+919800000001?body=hi");
    expect(handoff({ type: "emergency" }, t)).toEqual({ url: "tel:112", status: t.result.emergency });
  });

  it("offers to save only a new number that came with a name", () => {
    const t = STRINGS.hinglish;
    const fresh: Task = { type: "call", to: { name: "Rohit", phone: "+919876543210", contactId: null }, heardName: "Rohit" };
    expect(handoff(fresh, t)?.saveOffer).toEqual({ name: "Rohit", phone: "+919876543210" });
    expect(handoff({ type: "call", to: rahul }, t)?.saveOffer).toBeUndefined();
  });

  it("an incomplete task never produces a hand-off", () => {
    expect(handoff({ type: "call" }, STRINGS.en)).toBeNull();
    expect(handoff({ type: "whatsapp", to: rahul }, STRINGS.en)).toBeNull();
  });
});

describe("plans per language", () => {
  it.each([
    ["hinglish", "WhatsApp status kholo", "WhatsApp khul gaya hai. Neeche Status tab dabayiye."],
    ["hi", "व्हाट्सऐप स्टेटस खोलो", "WhatsApp खुल गया है। नीचे Status टैब दबाइए।"],
    ["en", "Open WhatsApp status", "WhatsApp is open. Press the Status tab at the bottom."],
  ] as const)("%s status: %s", (lang, text, status) => {
    const p = planFor(text, lang);
    expect(p).toMatchObject({ kind: "open", status });
  });

  it("WhatsApp opens WhatsApp Web on desktop and wa.me on phones", () => {
    expect(planFor("WhatsApp kholo", "hinglish", false)).toMatchObject({ url: "https://web.whatsapp.com/" });
    expect(planFor("WhatsApp kholo", "hinglish", true)).toMatchObject({ url: "https://wa.me/" });
  });

  it.each([
    ["hinglish", "Brightness kam karo", "App ki screen dim ki hai."],
    ["hi", "ब्राइटनेस कम करो", "ऐप की स्क्रीन धीमी की है।"],
    ["en", "Reduce the brightness", "I dimmed the app screen."],
  ] as const)("%s dim is honest", (lang, text, start) => {
    const p = planFor(text, lang);
    expect(p.kind).toBe("brightness");
    expect(p.kind === "brightness" && p.text.startsWith(start)).toBe(true);
  });

  it.each(LANGUAGES)("%s: sensitive intents always go to confirmation", (lang) => {
    const phrases: Record<Lang, string[]> = {
      hinglish: ["Rahul ko call karo", "Rahul ko message bhejo ki aa raha hoon", "Rahul ko SMS bhejo ki aa raha hoon", "Emergency call karo", "Kal subah 7 baje dawa ki yaad dilana"],
      hi: ["राहुल को कॉल करो", "राहुल को मैसेज भेजो कि आ रहा हूँ", "राहुल को एसएमएस भेजो कि आ रहा हूँ", "इमरजेंसी कॉल करो", "कल सुबह सात बजे दवा की याद दिलाना"],
      en: ["Call Rahul", "Send a message to Rahul that I am coming", "Send an SMS to Rahul that I am coming", "Call an ambulance", "Remind me to take medicine tomorrow at 7 am"],
    };
    for (const p of phrases[lang]) expect(planFor(p, lang).kind, p).toBe("confirm");
  });

  it("asking for a number accepts any valid Indian mobile, in words too", () => {
    const c = ctx("hinglish");
    const first = planFor("Rohit ko call karo", "hinglish");
    expect(first.kind).toBe("ask");
    if (first.kind !== "ask") return;
    const next = answer("nau aath saat chhe paanch chaar teen do ek zero", first.pending, c);
    expect(next).toMatchObject({ kind: "confirm", task: { to: { phone: "+919876543210", name: "Rohit" } } });
  });

  it("a brand-new command while waiting for a name replaces the question", () => {
    const first = planFor("call karo", "hinglish");
    if (first.kind !== "ask") throw new Error("expected ask");
    expect(answer("YouTube kholo", first.pending, ctx("hinglish"))).toBeNull();
  });

  it("'nahi' cancels any question", () => {
    const first = planFor("Rohit ko call karo", "hinglish");
    if (first.kind !== "ask") throw new Error("expected ask");
    expect(answer("nahi", first.pending, ctx("hinglish"))).toMatchObject({ kind: "say", text: "Theek hai, kuch nahi kiya." });
  });
});
