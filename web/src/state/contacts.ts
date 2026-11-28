import type { Contact } from "../engine/types";
import { readJSON, writeJSON } from "./storage";

/**
 * Editable contacts, stored only in this browser. A browser cannot read the
 * phone's real contacts. Demo numbers are fictional placeholders.
 */
export const DEFAULT_CONTACTS: Contact[] = [
  { id: "rahul", name: "Rahul", aliases: ["bete", "beta", "betaa", "son", "बेटे", "बेटा"], phone: "+919800000001", demo: true },
  { id: "sunita", name: "Sunita", aliases: [], phone: "+919800000002", demo: true },
  { id: "doctor-sharma", name: "Doctor Sharma", aliases: ["doctor", "dr", "daktar", "doktar", "डॉक्टर", "डाक्टर"], phone: "+919800000003", demo: true },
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
        (c.demo === undefined || typeof c.demo === "boolean"),
    )
  );
}

export function loadContacts(): Contact[] {
  return readJSON<Contact[]>(KEY, DEFAULT_CONTACTS, isContactList);
}

export function saveContacts(contacts: Contact[]): boolean {
  return writeJSON(KEY, contacts);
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
