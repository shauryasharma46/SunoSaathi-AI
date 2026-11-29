import { keyOf, levenshtein, tokenize } from "./normalize";
import { RECIPIENT_KEYS, STOP_KEYS, type Concept } from "./lexicon";
import { relationKeys } from "./relations";
import { isSiteKey } from "./sites";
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

/**
 * Fuzzy matches score below the clarify threshold on purpose: a near miss
 * ("Rahil") makes the assistant ask "Did you mean Rahul?" instead of guessing.
 */
const SCORE = { nameAndAlias: 0.97, name: 0.95, alias: 0.9, fuzzy: 0.55, ambiguous: 0.45, none: 0.4 };

function keysOf(text: string): string[] {
  return tokenize(text).map((t) => t.key);
}

/** Keys per contact, cached: an imported address book can hold 2000 entries. */
interface ContactKeys {
  name: string[];
  alias: string[];
}
const keyCache = new WeakMap<Contact, ContactKeys>();
function contactKeys(c: Contact): ContactKeys {
  let k = keyCache.get(c);
  if (!k) {
    k = { name: keysOf(c.name), alias: [...c.aliases.flatMap(keysOf), ...relationKeys(c.relation)] };
    keyCache.set(c, k);
  }
  return k;
}

/** Relation words ("bhai", "papa") may be politeness fillers elsewhere, so they are looked for among fillers too. */
function relationCandidates(tokens: TaggedToken[]): TaggedToken[] {
  return tokens.filter((t) => t.concepts.size === 0 && !STOP_KEYS.has(t.key) && t.key.length >= 2 && !/^\d/.test(t.key));
}

/** Tokens that could be part of a name: not glue, fillers, command words, digits or site names. */
function nameCandidates(tokens: TaggedToken[]): TaggedToken[] {
  return tokens.filter(
    (t) => !t.filler && t.concepts.size === 0 && !STOP_KEYS.has(t.key) && t.key.length >= 2 && !/^\d/.test(t.key) && !isSiteKey(t.key),
  );
}

/**
 * Strict fuzzy rule: one edit, same first letter, both words at least 4 letters.
 * "Rahil" ~ "Rahul" yes; "Shaurya" ~ "Sharma" no; "Sunil" ~ "Sunita" no.
 */
function isNearMiss(word: string, name: string): boolean {
  return word.length >= 4 && name.length >= 4 && word[0] === name[0] && levenshtein(word, name) === 1;
}

function scoreContact(contact: Contact, candidates: TaggedToken[], loose: TaggedToken[]): { score: number; kind: ContactMatchKind } {
  const { name: nameKeys, alias: aliasKeys } = contactKeys(contact);
  let nameHits = 0;
  let alias = false;
  let near = false;
  for (const t of candidates) {
    if (nameKeys.includes(t.key)) nameHits++;
    else if (aliasKeys.includes(t.key)) alias = true;
    else if (nameKeys.some((nk) => isNearMiss(t.key, nk))) near = true;
  }
  if (!alias) alias = loose.some((t) => !candidates.includes(t) && aliasKeys.includes(t.key));
  const name = nameHits > 0;
  // "Rahul Sharma" beats "Rahul Verma" when both words were said.
  const extra = Math.min(0.02, 0.01 * (nameHits - 1));
  if (name && alias) return { score: SCORE.nameAndAlias + extra, kind: "name" };
  if (name) return { score: SCORE.name + extra, kind: "name" };
  if (alias) return { score: SCORE.alias, kind: "alias" };
  if (near) return { score: SCORE.fuzzy, kind: "fuzzy" };
  return { score: 0, kind: "none" };
}

/** The name as the user said it, for honest follow-ups ("Rohit ka number bataiye"). */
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
  const loose = relationCandidates(tokens);
  const spoken = spokenName(tokens, candidates);
  const scored = contacts
    .map((c) => ({ contact: c, ...scoreContact(c, candidates, loose) }))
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

export function contactKey(name: string): string {
  return keyOf(name);
}
