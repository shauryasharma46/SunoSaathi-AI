import type { Lang } from "../i18n/types";
import type { RelationId } from "./relations";

export const INTENTS = [
  "call",
  "whatsapp_message",
  "send_sms",
  "emergency_call",
  "open_whatsapp",
  "save_contact",
  "open_youtube",
  "open_spotify",
  "open_site",
  "google_search",
  "maps_directions",
  "set_reminder",
  "list_reminders",
  "ask_time",
  "ask_date",
  "help",
  "set_brightness",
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
  /** Canonical contact name when resolved, the name as heard, or a phone number. */
  contact: string | null;
  message: string | null;
  /** ISO 8601 timestamp for reminders. */
  time: string | null;
  /**
   * Free-text slot: search query, destination, site id/name,
   * "captions" | "voice" for change_mode, "up" | "down" for set_brightness,
   * "status" for open_whatsapp.
   */
  query: string | null;
  language: Lang;
  confidence: number;
}

export interface Contact {
  id: string;
  name: string;
  aliases: string[];
  /** Main number, E.164 (+91… for India). */
  phone: string;
  /** Other numbers from an import, shown but not dialled automatically. */
  otherPhones?: string[];
  /** Relation label set by the user ("son", "mother"…), matched by voice like an alias. */
  relation?: RelationId;
  /** Shipped demo entry with a fictional number. */
  demo?: boolean;
}

export type ContactMatchKind = "name" | "alias" | "fuzzy" | "ambiguous" | "none";
export type ClarifyField = "contact" | "message" | "time" | "query";

/** Engine-side details that are not part of the strict result schema. */
export interface ParseMeta {
  contactId: string | null;
  contactMatch: ContactMatchKind;
  spokenName: string | null;
  candidateIds: string[];
  clarify: ClarifyField | null;
  /** Valid Indian mobile number found in the command, as +91XXXXXXXXXX. */
  phone: string | null;
  /** Known site id for open_site, null for an unknown site name. */
  site: string | null;
  /** "question" when google_search comes from a general question we refuse to answer ourselves. */
  source: "question" | null;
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
