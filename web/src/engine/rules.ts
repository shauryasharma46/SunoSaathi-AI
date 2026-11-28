import { tokenize } from "./normalize";
import { conceptsFor, SPLIT_KEYS, STOP_KEYS, type Concept } from "./lexicon";
import { matchContact, type ContactMatch, type TaggedToken } from "./contacts";
import { parseTime } from "./time";
import { detectLanguage } from "./language";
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

export function parseRules(input: string, ctx: ParseContext): ParseOutcome {
  const text = input.trim().slice(0, MAX_INPUT_LENGTH);
  const baseTokens = tokenize(text);
  const tokens: TaggedToken[] = baseTokens.map((t) => ({ ...t, concepts: conceptsFor(t.key) }));
  const language = detectLanguage(baseTokens, ctx.uiLang);
  const core = tokens.filter((t) => !t.filler);

  const meta: ParseMeta = { contactId: null, contactMatch: "none", spokenName: null, candidateIds: [], clarify: null };
  const done = (intent: IntentName, confidence: number, fields: Partial<IntentResult> = {}, clarify: ClarifyField | null = null): ParseOutcome => {
    meta.clarify = confidence < CLARIFY_THRESHOLD ? clarify : null;
    return {
      result: { intent, contact: null, message: null, time: null, query: null, language, confidence, ...fields },
      meta,
    };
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
    (t, i) => SPLIT_KEYS.has(t.key) && core.slice(0, i).some((h) => h.concepts.has("MESSAGE") || h.concepts.has("SEND") || h.concepts.has("WHATSAPP")),
  );
  const head = splitIdx >= 0 ? core.slice(0, splitIdx) : core;
  const body = messageAfter(text, splitIdx >= 0 ? core[splitIdx] : undefined);

  // 2. Mode change: "bolkar nahi, screen par jawab do" / "don't speak" / "captions only".
  const speakNeg = has(head, "SPEAK") && has(head, "NEG");
  const screenAnswer = has(head, "SCREEN") && (has(head, "ANSWER") || has(head, "ONLY"));
  if (speakNeg || screenAnswer) return done("change_mode", 0.9, { query: "captions" });
  if (has(head, "SPEAK") && (has(head, "ANSWER") || has(head, "OPEN"))) return done("change_mode", 0.85, { query: "voice" });

  // 3. Reminder: "kal subah 7 baje dawa ki yaad dilana".
  if (has(head, "REMIND")) {
    const parsed = parseTime(head, ctx.now);
    const subject = extractPhrase(head, (t, i) => t.concepts.has("REMIND") || (parsed?.used.has(i) ?? false));
    if (!parsed) return done("set_reminder", 0.5, { message: subject }, "time");
    return done("set_reminder", 0.95, { message: subject, time: parsed.date.toISOString() });
  }

  // 4. WhatsApp message: "Rahul ko message bhejo ki ...".
  const wantsMessage = has(head, "MESSAGE") || (splitIdx >= 0 && (has(head, "SEND") || has(head, "WHATSAPP")));
  const whatsappToPerson = has(head, "WHATSAPP") && !has(head, "OPEN") && matchContact(head, ctx.contacts).score >= 0.75;
  if (wantsMessage || whatsappToPerson) {
    const m = matchContact(head, ctx.contacts);
    const contact = useContact(m);
    if (!m.contact) return done("whatsapp_message", Math.min(m.score, 0.45), { contact, message: body }, "contact");
    if (!body) return done("whatsapp_message", 0.55, { contact, message: null }, "message");
    return done("whatsapp_message", m.score, { contact, message: body }, m.score < CLARIFY_THRESHOLD ? "contact" : null);
  }

  // 5. Call: "Mere bete Rahul ko call lagao".
  if (has(head, "CALL")) {
    const m = matchContact(head, ctx.contacts);
    const contact = useContact(m);
    return done("call", m.contact ? m.score : Math.min(m.score, 0.4), { contact }, "contact");
  }

  // 6. YouTube: "YouTube par Hanuman Chalisa chalao".
  if (has(head, "YOUTUBE")) {
    const query = extractPhrase(head, (t) => ["YOUTUBE", "PLAY", "OPEN", "SEARCH"].some((c) => t.concepts.has(c as Concept)));
    return done("open_youtube", 0.9, { query });
  }

  // 7. Google: "Google par weather search karo".
  if (has(head, "GOOGLE") || has(head, "SEARCH")) {
    const query = extractPhrase(head, (t) => ["GOOGLE", "SEARCH", "OPEN"].some((c) => t.concepts.has(c as Concept)));
    return query ? done("google_search", 0.9, { query }) : done("google_search", 0.5, {}, "query");
  }

  // 8. Open WhatsApp.
  if (has(head, "WHATSAPP")) return done("open_whatsapp", has(head, "OPEN") ? 0.95 : 0.8);

  // 9. Time and date questions.
  if (has(head, "TIME_WORD") && (has(head, "QUESTION") || has(head, "NOW"))) return done("ask_time", 0.95);
  if (has(head, "DAY_WORD") && (has(head, "QUESTION") || has(head, "TODAY"))) return done("ask_date", 0.95);

  return done("unknown", 0);
}
