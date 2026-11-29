import { keyOf } from "./normalize";

/**
 * Relation labels a user can put on any contact (also imported ones), so
 * "bete ko call karo" or "mummy ko message" finds the right person.
 * Words are matched exactly in key space, never fuzzily.
 */
export const RELATION_IDS = ["son", "daughter", "father", "mother", "wife", "husband", "brother", "sister", "grandchild", "doctor", "friend"] as const;
export type RelationId = (typeof RELATION_IDS)[number];

const WORDS: Record<RelationId, string[]> = {
  son: ["beta", "bete", "betaa", "son", "बेटा", "बेटे"],
  daughter: ["beti", "bitiya", "daughter", "बेटी", "बिटिया"],
  father: ["papa", "pappa", "pitaji", "pita", "dad", "daddy", "father", "पापा", "पिताजी", "पिता"],
  mother: ["mummy", "mumma", "mamma", "maa", "ma", "mom", "mother", "mataji", "मम्मी", "माँ", "मां", "माताजी"],
  wife: ["wife", "patni", "biwi", "gharwali", "पत्नी", "बीवी"],
  husband: ["husband", "pati", "पति"],
  brother: ["bhai", "bhaiya", "brother", "भाई", "भैया"],
  sister: ["behen", "behan", "didi", "sister", "बहन", "दीदी"],
  grandchild: ["pota", "poti", "nati", "natin", "grandson", "granddaughter", "पोता", "पोती", "नाती", "नातिन"],
  doctor: ["doctor", "dr", "daktar", "doktar", "डॉक्टर", "डाक्टर"],
  friend: ["dost", "friend", "दोस्त"],
};

const KEYS = new Map<RelationId, string[]>(RELATION_IDS.map((id) => [id, WORDS[id].map(keyOf)]));

export function relationKeys(id: RelationId | undefined): string[] {
  return id ? KEYS.get(id) ?? [] : [];
}

/** "Papa" said as a name -> "father", so the saved contact also answers to "papa ko call karo". */
export function relationForWord(word: string): RelationId | undefined {
  const k = keyOf(word.trim());
  return RELATION_IDS.find((id) => KEYS.get(id)!.includes(k));
}

export function isRelationId(v: unknown): v is RelationId {
  return typeof v === "string" && (RELATION_IDS as readonly string[]).includes(v);
}
