import { joinSplitWords, keyOf, tokenize } from "./normalize";
import { conceptsFor, SPLIT_KEYS, STOP_KEYS, type Concept } from "./lexicon";
import { matchContact, type ContactMatch, type TaggedToken } from "./contacts";
import { parseTime } from "./time";
import { detectLanguage } from "./language";
import { findPhone, formatPhone } from "./phone";
import { matchSite } from "./sites";
import {
  CLARIFY_THRESHOLD,
  MAX_INPUT_LENGTH,
  type ClarifyField,
  type IntentName,
  type IntentResult,
  type ParseContext,
  type ParseMeta,
  type ParseOutcome,
} from "./types";

const has = (tokens: TaggedToken[], c: Concept) => tokens.some((t) => t.concepts.has(c));
const hasAny = (tokens: TaggedToken[], cs: Concept[]) => cs.some((c) => has(tokens, c));
const tagged = (t: TaggedToken, cs: Concept[]) => cs.some((c) => t.concepts.has(c));

/**
 * Join the raw words of a span, dropping `drop` tokens anywhere and glue words
 * at both ends: "par Hanuman Chalisa" -> "Hanuman Chalisa", "dawa ki" -> "dawa".
 */
function extractPhrase(tokens: TaggedToken[], drop: (t: TaggedToken, i: number) => boolean): string | null {
  const kept = tokens.filter((t, i) => !t.filler && !drop(t, i));
  let a = 0;
  let b = kept.length;
  while (a < b && STOP_KEYS.has(kept[a].key)) a++;
  while (b > a && STOP_KEYS.has(kept[b - 1].key)) b--;
  const words = kept.slice(a, b).map((t) => t.raw);
  return words.length ? words.join(" ") : null;
}

/** Message content: the original text after "ki"/"that", trimmed of punctuation. */
function messageAfter(text: string, split: TaggedToken | undefined): string | null {
  if (!split) return null;
  const body = text.slice(split.end).replace(/^[\s,:;\-–—]+/, "").replace(/[\s।.!]+$/, "").trim();
  return body.length ? body.slice(0, MAX_INPUT_LENGTH) : null;
}

/** Verbs that mean "play this" — with no app named, the media goes to a YouTube search. */
const MEDIA_VERBS = new Set(
  ["chalao", "chala", "chalaiye", "bajao", "baja", "sunao", "suna", "lagao", "laga", "play", "चलाओ", "चला", "चलाइए", "बजाओ", "बजा", "सुनाओ", "सुना", "लगाओ", "लगा"].map(keyOf),
);

/** Words around "save as contact" that are never part of the name. */
const CONTACT_WORDS = new Set(["contact", "contacts", "kontakt", "कॉन्टैक्ट", "कांटेक्ट", "naam", "नाम", "name", "mobile", "मोबाइल"].map(keyOf));

export function parseRules(input: string, ctx: ParseContext): ParseOutcome {
  const text = joinSplitWords(input.trim()).slice(0, MAX_INPUT_LENGTH);
  const baseTokens = tokenize(text);
  const tokens: TaggedToken[] = baseTokens.map((t) => ({ ...t, concepts: conceptsFor(t.key) }));
  const language = detectLanguage(baseTokens, ctx.uiLang);
  const core = tokens.filter((t) => !t.filler);

  const meta: ParseMeta = {
    contactId: null, contactMatch: "none", spokenName: null, candidateIds: [], clarify: null, phone: null, site: null, source: null,
  };
  const done = (intent: IntentName, confidence: number, fields: Partial<IntentResult> = {}, clarify: ClarifyField | null = null): ParseOutcome => {
    meta.clarify = confidence < CLARIFY_THRESHOLD ? clarify : null;
    return { result: { intent, contact: null, message: null, time: null, query: null, language, confidence, ...fields }, meta };
  };
  const useContact = (m: ContactMatch) => {
    meta.contactId = m.contact?.id ?? null;
    meta.contactMatch = m.kind;
    meta.spokenName = m.spoken;
    meta.candidateIds = m.candidates.map((c) => c.id);
    return m.contact?.name ?? m.spoken;
  };

  if (!core.length) return done("unknown", 0);

  // 1. Short yes/no answers ("haan", "ji haan", "nahi, rehne do").
  const yesNoOnly = core.length <= 3 && core.every((t) => t.concepts.has("YES") || t.concepts.has("NO") || STOP_KEYS.has(t.key));
  if (yesNoOnly && has(core, "NO")) return done("confirm_no", 0.95);
  if (yesNoOnly && has(core, "YES")) return done("confirm_yes", 0.95);

  // Split "<command> ki <message>" so message words never trigger other intents.
  const splitIdx = core.findIndex(
    (t, i) => SPLIT_KEYS.has(t.key) && core.slice(0, i).some((h) => tagged(h, ["MESSAGE", "SMS", "SEND", "WHATSAPP"])),
  );
  const head = splitIdx >= 0 ? core.slice(0, splitIdx) : core;
  const body = messageAfter(text, splitIdx >= 0 ? core[splitIdx] : undefined);
  const phone = findPhone(head);
  if (phone) meta.phone = phone.phone;

  // 2. Mode change: "bolkar nahi, screen par jawab do" / "don't speak" / "captions only".
  const speakNeg = has(head, "SPEAK") && has(head, "NEG");
  const screenAnswer = has(head, "SCREEN") && hasAny(head, ["ANSWER", "ONLY"]);
  if (speakNeg || screenAnswer) return done("change_mode", 0.9, { query: "captions" });
  if (has(head, "SPEAK") && hasAny(head, ["ANSWER", "OPEN"])) return done("change_mode", 0.85, { query: "voice" });

  // 3. In-app brightness: "brightness kam karo" / "screen dim karo". Never the device brightness.
  if (has(head, "BRIGHTNESS") || (has(head, "SCREEN") && has(head, "DIM"))) {
    if (has(head, "UP")) return done("set_brightness", 0.9, { query: "up" });
    if (hasAny(head, ["DOWN", "DIM"])) return done("set_brightness", 0.9, { query: "down" });
  }

  // 4. Emergency: "112 par call karo", "police bulao", "emergency".
  if (has(head, "EMERGENCY")) return done("emergency_call", 0.9, { contact: "112" });

  // 5. Reminders: list ("mere reminders dikhao") or set ("kal subah 7 baje dawa ki yaad dilana").
  if (has(head, "REMIND")) {
    const parsed = parseTime(head, ctx.now);
    if (!parsed && hasAny(head, ["LIST", "QUESTION", "ANSWER", "WH"])) return done("list_reminders", 0.9);
    const subject = extractPhrase(head, (t, i) => t.concepts.has("REMIND") || (parsed?.used.has(i) ?? false));
    if (!parsed) return done("set_reminder", 0.5, { message: subject }, "time");
    return done("set_reminder", 0.95, { message: subject, time: parsed.date.toISOString() });
  }

  // 5b. Save a number: "Rahul ka number 9876543210 save karo". The UI confirms before saving.
  if (has(head, "SAVE") && (phone || has(head, "NUMBER") || head.some((t) => CONTACT_WORDS.has(t.key)))) {
    const name = extractPhrase(
      head,
      (t, i) => tagged(t, ["SAVE", "NUMBER", "CALL"]) || CONTACT_WORDS.has(t.key) || (phone?.used.has(i) ?? false),
    );
    return done("save_contact", 0.9, { contact: name ? name.slice(0, 40) : null });
  }

  // 6. Messages: SMS or WhatsApp, to a contact or a number.
  const isSms = has(head, "SMS");
  const wantsMessage = isSms || has(head, "MESSAGE") || (splitIdx >= 0 && hasAny(head, ["SEND", "WHATSAPP"]));
  // Fillers stay in for matching: "bhai" is politeness in general but a relation label on a contact.
  const headWithFillers = splitIdx >= 0 ? tokens.filter((t) => t.end <= core[splitIdx].start) : tokens;
  const contactInHead = matchContact(headWithFillers, ctx.contacts);
  const whatsappToPerson = has(head, "WHATSAPP") && !hasAny(head, ["OPEN", "STATUS", "WEB"]) && (contactInHead.score >= 0.9 || !!phone);
  if (wantsMessage || whatsappToPerson) {
    const intent = isSms ? "send_sms" : "whatsapp_message";
    if (phone) return done(intent, body ? 0.95 : 0.55, { contact: formatPhone(phone.phone), message: body }, "message");
    const contact = useContact(contactInHead);
    if (!contactInHead.contact) return done(intent, Math.min(contactInHead.score, 0.45), { contact, message: body }, "contact");
    if (contactInHead.score < CLARIFY_THRESHOLD) return done(intent, contactInHead.score, { contact, message: body }, "contact");
    if (!body) return done(intent, 0.55, { contact, message: null }, "message");
    return done(intent, contactInHead.score, { contact, message: body });
  }

  // 7. Call: "Mere bete Rahul ko call lagao" / "9876543210 par call karo".
  //    An explicit search wins: "search best mobile phone on Google" is not a call.
  if (has(head, "CALL") && !hasAny(head, ["GOOGLE", "SEARCH", "YOUTUBE", "SPOTIFY"])) {
    if (phone) return done("call", 0.95, { contact: formatPhone(phone.phone) });
    const contact = useContact(contactInHead);
    return done("call", contactInHead.contact ? contactInHead.score : Math.min(contactInHead.score, 0.4), { contact }, "contact");
  }

  // 8. Maps: "Gwalior station ka raasta" / "Gwalior station kaise jaayein".
  if (has(head, "MAPS") || (has(head, "WH") && has(head, "GO"))) {
    const query = extractPhrase(head, (t) => tagged(t, ["MAPS", "GO", "WH", "OPEN", "PLAY", "ANSWER", "SEND", "QUESTION", "SEARCH", "GOOGLE"]));
    if (query) return done("maps_directions", 0.9, { query });
    if (has(head, "OPEN")) {
      meta.site = "maps";
      return done("open_site", 0.95, { query: "maps" });
    }
    return done("maps_directions", 0.5, {}, "query");
  }

  // 9. WhatsApp status / web. WhatsApp has no direct status link; the UI says so.
  if (has(head, "WHATSAPP") && has(head, "STATUS")) return done("open_whatsapp", 0.95, { query: "status" });
  // "स्टेटस दिखाओ" / "status kholo" on its own means WhatsApp status.
  if (has(head, "STATUS") && hasAny(head, ["OPEN", "PLAY", "ANSWER"])) return done("open_whatsapp", 0.85, { query: "status" });
  if (has(head, "WHATSAPP") && has(head, "WEB")) {
    meta.site = "whatsapp_web";
    return done("open_site", 0.95, { query: "whatsapp_web" });
  }

  // 10. Known sites: "Insta kholo", "Reels kholo", "Shorts kholo", "Gmail kholo".
  const site = matchSite(head);
  const searching = hasAny(head, ["GOOGLE", "SEARCH"]);
  if (site && !searching && (!has(head, "YOUTUBE") || site.id === "shorts")) {
    meta.site = site.id;
    return done("open_site", 0.95, { query: site.id });
  }

  // 10b. Spotify: "Spotify par Arijit Singh ke gaane chalao" / "Spotify kholo".
  if (has(head, "SPOTIFY")) {
    const query = extractPhrase(head, (t) => tagged(t, ["SPOTIFY", "PLAY", "OPEN", "SEARCH"]));
    return done("open_spotify", 0.9, { query });
  }

  // 11. YouTube: "YouTube kholo" / "Hanuman Chalisa YouTube par lagao".
  if (has(head, "YOUTUBE")) {
    const query = extractPhrase(head, (t) => tagged(t, ["YOUTUBE", "PLAY", "OPEN", "SEARCH"]));
    return done("open_youtube", 0.9, { query });
  }

  // 12. Google: "Google par weather search karo" / "Google kholo".
  if (searching) {
    const query = extractPhrase(head, (t) => tagged(t, ["GOOGLE", "SEARCH", "OPEN"]));
    if (query) return done("google_search", 0.9, { query });
    if (has(head, "GOOGLE")) {
      meta.site = "google";
      return done("open_site", 0.9, { query: "google" });
    }
    return done("google_search", 0.5, {}, "query");
  }

  // 13. Open WhatsApp.
  if (has(head, "WHATSAPP")) return done("open_whatsapp", has(head, "OPEN") ? 0.95 : 0.8);

  // 14. Built-in answers: time, date, what can you do.
  if (has(head, "TIME_WORD") && hasAny(head, ["QUESTION", "NOW"])) return done("ask_time", 0.95);
  if (has(head, "DAY_WORD") && hasAny(head, ["QUESTION", "TODAY"])) return done("ask_date", 0.95);
  if (has(head, "HELP") || (has(head, "CAN") && hasAny(head, ["QUESTION", "WH"]))) return done("help", 0.9);

  // 14b. "Hanuman Chalisa chalao" / "किशोर कुमार के गाने बजाओ": media with no app named -> YouTube search.
  if (head.some((t) => MEDIA_VERBS.has(t.key))) {
    const query = extractPhrase(head, (t) => tagged(t, ["PLAY", "OPEN"]));
    if (query) return done("open_youtube", 0.85, { query });
  }

  // 15. General questions (weather, news, facts): never invent an answer, open a search instead.
  if (hasAny(head, ["INFO", "WH", "QUESTION"])) {
    meta.source = "question";
    const query = extractPhrase(head, () => false) ?? text;
    return done("google_search", 0.8, { query: query.replace(/[?？।]+$/, "") });
  }

  // 16. "<anything> kholo": open a known site, else the UI falls back to Google.
  if (has(head, "OPEN")) {
    const name = extractPhrase(head, (t) => t.concepts.has("OPEN"));
    if (name) return done("open_site", 0.8, { query: name });
  }

  return done("unknown", 0);
}
