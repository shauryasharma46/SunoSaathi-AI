import type { Lang } from "../i18n/types";

export const INTENTS = [
  "call",
  "whatsapp_message",
  "open_whatsapp",
  "open_youtube",
  "google_search",
  "set_reminder",
  "ask_time",
  "ask_date",
  "confirm_yes",
  "confirm_no",
  "change_mode",
  "unknown",
] as const;
export type IntentName = (typeof INTENTS)[number];

/** Below this, the assistant asks exactly one clarifying question. */
export const CLARIFY_THRESHOLD = 0.6;
export const MAX_INPUT_LENGTH = 300;

/** The contract shared by the rule engine and the (optional) LLM route. */
export interface IntentResult {
  intent: IntentName;
  /** Canonical contact name when resolved, otherwise the name as heard. */
  contact: string | null;
  message: string | null;
  /** ISO 8601 timestamp for reminders. */
  time: string | null;
  /** Search query, or the target mode for change_mode ("captions" | "voice"). */
  query: string | null;
  language: Lang;
  confidence: number;
}

export interface Contact {
  id: string;
  name: string;
  aliases: string[];
  phone: string;
}

export type ContactMatchKind = "name" | "alias" | "fuzzy" | "weak" | "ambiguous" | "none";
export type ClarifyField = "contact" | "message" | "time" | "query";

/** Engine-side details that are not part of the strict result schema. */
export interface ParseMeta {
  contactId: string | null;
  contactMatch: ContactMatchKind;
  spokenName: string | null;
  candidateIds: string[];
  clarify: ClarifyField | null;
}

export interface ParseOutcome {
  result: IntentResult;
  meta: ParseMeta;
}

export interface ParseContext {
  contacts: Contact[];
  now: Date;
  uiLang: Lang;
}
