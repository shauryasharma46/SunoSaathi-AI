import type { Contact } from "../engine/types";
import { isRelationId, type RelationId } from "../engine/relations";
import { readJSON, writeJSON } from "./storage";

/**
 * Editable contacts, stored only in this browser. A browser cannot read the
 * phone's real contacts. Demo numbers are fictional placeholders.
 */
export const DEFAULT_CONTACTS: Contact[] = [
  { id: "rahul", name: "Rahul", aliases: ["bete", "beta", "betaa", "son", "बेटे", "बेटा"], phone: "+919800000001", relation: "son", demo: true },
  { id: "sunita", name: "Sunita", aliases: [], phone: "+919800000002", demo: true },
  { id: "doctor-sharma", name: "Doctor Sharma", aliases: ["doctor", "dr", "daktar", "doktar", "डॉक्टर", "डाक्टर"], phone: "+919800000003", relation: "doctor", demo: true },
];

const KEY = "contacts";

function isContactList(v: unknown): v is Contact[] {
  return (
    Array.isArray(v) &&
    v.every(
      (c) =>
        c && typeof c === "object" &&
        typeof c.id === "string" && typeof c.name === "string" && typeof c.phone === "string" &&
        Array.isArray(c.aliases) && c.aliases.every((a: unknown) => typeof a === "string") &&
        (c.demo === undefined || typeof c.demo === "boolean") &&
        (c.relation === undefined || isRelationId(c.relation)) &&
        (c.otherPhones === undefined || (Array.isArray(c.otherPhones) && c.otherPhones.every((p: unknown) => typeof p === "string"))),
    )
  );
}

export function loadContacts(): Contact[] {
  return readJSON<Contact[]>(KEY, DEFAULT_CONTACTS, isContactList);
}

export function saveContacts(contacts: Contact[]): boolean {
  return writeJSON(KEY, contacts);
}

/**
 * Save by voice ("Rahul ka number 98… save karo"): a contact with the same
 * name gets the new number; otherwise a new contact is added. Returns the list
 * and whether the save was read back from storage.
 */
export function upsertContact(list: Contact[], name: string, phone: string, relation?: RelationId): { contacts: Contact[]; contact: Contact; saved: boolean } {
  const same = findByName(list, name);
  const contact: Contact = same
    ? { ...same, phone, demo: undefined, relation: same.relation ?? relation }
    : { ...makeContact(name, phone, ""), ...(relation ? { relation } : {}) };
  const contacts = same ? list.map((c) => (c.id === same.id ? contact : c)) : [...list, contact];
  const saved = saveContacts(contacts) && loadContacts().some((c) => c.id === contact.id && c.phone === phone);
  return { contacts, contact, saved };
}

export function findByName(list: Contact[], name: string): Contact | undefined {
  const k = name.trim().toLowerCase();
  return list.find((c) => c.name.toLowerCase() === k);
}

/** Trim, cap lengths and split nicknames. Input is rendered as text only, never HTML. */
export function makeContact(name: string, phone: string, nicknames: string): Contact {
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 40);
  return {
    id: `${clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}-${Date.now().toString(36)}`,
    name: clean,
    aliases: nicknames
      .split(/[,،]/)
      .map((s) => s.trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 5),
    phone,
  };
}
