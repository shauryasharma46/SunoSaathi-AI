import { keyOf, levenshtein, tokenize } from "./normalize";
import { RECIPIENT_KEYS, STOP_KEYS, type Concept } from "./lexicon";
import type { Contact, ContactMatchKind } from "./types";

export interface TaggedToken {
  raw: string;
  rom: string;
  key: string;
  start: number;
  end: number;
  filler: boolean;
  concepts: Set<Concept>;
}

export interface ContactMatch {
  contact: Contact | null;
  kind: ContactMatchKind;
  score: number;
  spoken: string | null;
  candidates: Contact[];
}

const SCORE = { nameAndAlias: 0.97, name: 0.95, alias: 0.9, fuzzy: 0.75, weak: 0.5, ambiguous: 0.45, none: 0.4 };

function keysOf(text: string): string[] {
  return tokenize(text).map((t) => t.key);
}

/** Tokens that could be part of a name: not glue, not fillers, not command words. */
function nameCandidates(tokens: TaggedToken[]): TaggedToken[] {
  return tokens.filter((t) => !t.filler && t.concepts.size === 0 && !STOP_KEYS.has(t.key) && t.key.length >= 2 && !/^\d/.test(t.key));
}

function scoreContact(contact: Contact, candidates: TaggedToken[]): { score: number; kind: ContactMatchKind } {
  const nameKeys = keysOf(contact.name);
  const aliasKeys = contact.aliases.flatMap(keysOf);
  let name = false;
  let alias = false;
  let bestDist = Infinity;
  for (const t of candidates) {
    if (nameKeys.includes(t.key)) name = true;
    else if (aliasKeys.includes(t.key)) alias = true;
    else if (t.key.length >= 3) {
      for (const nk of nameKeys) {
        if (nk.length >= 4) bestDist = Math.min(bestDist, levenshtein(t.key, nk));
      }
    }
  }
  if (name && alias) return { score: SCORE.nameAndAlias, kind: "name" };
  if (name) return { score: SCORE.name, kind: "name" };
  if (alias) return { score: SCORE.alias, kind: "alias" };
  if (bestDist === 1) return { score: SCORE.fuzzy, kind: "fuzzy" };
  if (bestDist === 2) return { score: SCORE.weak, kind: "weak" };
  return { score: 0, kind: "none" };
}

/** The name as the user said it, for honest clarification ("'Rohit' nahi mila"). */
function spokenName(tokens: TaggedToken[], candidates: TaggedToken[]): string | null {
  for (let i = 0; i < tokens.length; i++) {
    if (RECIPIENT_KEYS.has(tokens[i].key)) {
      const before = tokens[i - 1];
      const after = tokens[i + 1];
      if (before && candidates.includes(before)) return before.raw;
      if (after && candidates.includes(after)) return after.raw;
    }
  }
  return candidates[0]?.raw ?? null;
}

export function matchContact(tokens: TaggedToken[], contacts: Contact[]): ContactMatch {
  const candidates = nameCandidates(tokens);
  const spoken = spokenName(tokens, candidates);
  const scored = contacts
    .map((c) => ({ contact: c, ...scoreContact(c, candidates) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) return { contact: null, kind: "none", score: SCORE.none, spoken, candidates: [] };
  const [top, second] = scored;
  if (second && second.score === top.score) {
    return {
      contact: null,
      kind: "ambiguous",
      score: SCORE.ambiguous,
      spoken,
      candidates: scored.filter((s) => s.score === top.score).map((s) => s.contact),
    };
  }
  return { contact: top.contact, kind: top.kind, score: top.score, spoken, candidates: [top.contact] };
}

/** Exposed for the contact editor: does this text name exactly one contact? */
export function contactKey(name: string): string {
  return keyOf(name);
}
