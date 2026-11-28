import { parseRules } from "./rules";
import { validateIntent } from "./schema";
import { tokenize } from "./normalize";
import { conceptsFor } from "./lexicon";
import { matchContact, type ContactMatch } from "./contacts";
import type { Contact, ParseContext, ParseOutcome } from "./types";

export * from "./types";
export { validateIntent } from "./schema";
export type { ContactMatch } from "./contacts";

/** Match a bare answer like "Rahul" or "राहुल" against contacts (used after "who do you want to call?"). */
export function findContact(text: string, contacts: Contact[]): ContactMatch {
  const tokens = tokenize(text).map((t) => ({ ...t, concepts: conceptsFor(t.key) }));
  return matchContact(tokens, contacts);
}

/**
 * Primary, keyless path. The result is validated against the same strict
 * schema an LLM response would face; a rule bug degrades to "unknown"
 * instead of reaching the action layer with a malformed object.
 */
export function parseCommand(text: string, ctx: ParseContext): ParseOutcome {
  const outcome = parseRules(text, ctx);
  const check = validateIntent(outcome.result);
  if (check.ok) return { ...outcome, result: check.value };
  console.warn("Rule engine produced an invalid result:", check.error);
  return {
    result: { intent: "unknown", contact: null, message: null, time: null, query: null, language: outcome.result.language, confidence: 0 },
    meta: { contactId: null, contactMatch: "none", spokenName: null, candidateIds: [], clarify: null },
  };
}
