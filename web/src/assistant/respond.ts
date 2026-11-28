import { CLARIFY_THRESHOLD, type Contact, type ContactMatch, type ParseOutcome } from "../engine";
import type { ModeName, Strings } from "../i18n/types";

/** What the assistant does next. Pure data: the UI decides how to show and execute it. */
export type Step =
  | { kind: "say"; text: string; examples?: string[] }
  | { kind: "clarify-contact"; text: string; options: Contact[] }
  | { kind: "confirm-call"; contact: Contact };

export interface RespondContext {
  t: Strings;
  contacts: Contact[];
  now: Date;
}

const byId = (contacts: Contact[], ids: string[]) => ids.map((id) => contacts.find((c) => c.id === id)).filter((c): c is Contact => !!c);

function clarifyCall(o: ParseOutcome, { t, contacts }: RespondContext): Step {
  const { meta } = o;
  const candidates = byId(contacts, meta.candidateIds);
  if ((meta.contactMatch === "weak" || meta.contactMatch === "fuzzy") && candidates.length === 1) {
    return { kind: "clarify-contact", text: t.replies.didYouMean(candidates[0].name), options: candidates };
  }
  if (meta.contactMatch === "ambiguous" && candidates.length > 1) {
    return { kind: "clarify-contact", text: t.replies.whoToCall, options: candidates };
  }
  const prefix = meta.spokenName ? `${t.replies.notFound(meta.spokenName)} ` : "";
  return { kind: "clarify-contact", text: prefix + t.replies.whoToCall, options: contacts };
}

/** First response to a parsed command. */
export function decide(o: ParseOutcome, ctx: RespondContext): Step {
  const { t, contacts, now } = ctx;
  const { result, meta } = o;
  const r = t.replies;
  const understood = (summary: string): Step => ({ kind: "say", text: `${r.understood(summary)} ${r.nextStep}` });

  switch (result.intent) {
    case "call": {
      const contact = contacts.find((c) => c.id === meta.contactId);
      if (contact && result.confidence >= CLARIFY_THRESHOLD) return { kind: "confirm-call", contact };
      return clarifyCall(o, ctx);
    }
    case "ask_time":
      return { kind: "say", text: r.timeNow(now) };
    case "ask_date":
      return { kind: "say", text: r.dateToday(now) };
    case "confirm_yes":
    case "confirm_no":
      return { kind: "say", text: r.nothingToConfirm };
    case "whatsapp_message":
      return understood(r.summary.whatsappMessage(result.contact, result.message));
    case "open_whatsapp":
      return understood(r.summary.openWhatsapp);
    case "open_youtube":
      return understood(r.summary.youtube(result.query));
    case "google_search":
      return understood(r.summary.google(result.query));
    case "set_reminder":
      return understood(r.summary.reminder(result.time ? r.when(new Date(result.time), now) : null, result.message));
    case "change_mode":
      return understood(r.summary.mode((result.query as ModeName) ?? "captions"));
    case "unknown":
    default:
      return { kind: "say", text: r.unknown, examples: [...r.examples] };
  }
}

/**
 * The user's answer to "who do you want to call?". This is the one clarifying
 * question: if the answer still does not resolve, give up honestly.
 */
export function resolveContactAnswer(o: ParseOutcome, match: ContactMatch, options: Contact[], ctx: RespondContext): Step {
  const { intent } = o.result;
  if (intent === "confirm_no") return { kind: "say", text: ctx.t.replies.cancelled };
  if (intent === "confirm_yes" && options.length === 1) return { kind: "confirm-call", contact: options[0] };
  if (match.contact && (match.kind === "name" || match.kind === "alias" || match.kind === "fuzzy")) {
    return { kind: "confirm-call", contact: match.contact };
  }
  return { kind: "say", text: ctx.t.replies.giveUpContact };
}
