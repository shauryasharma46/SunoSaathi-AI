import type { Contact } from "../engine/types";
import { readJSON, writeJSON } from "./storage";

/**
 * Editable demo contacts. A browser cannot read the phone's real contacts.
 * Numbers are fictional placeholders, not real people.
 */
export const DEFAULT_CONTACTS: Contact[] = [
  { id: "rahul", name: "Rahul", aliases: ["bete", "beta", "betaa", "son", "बेटे", "बेटा"], phone: "+919800000001" },
  { id: "sunita", name: "Sunita", aliases: [], phone: "+919800000002" },
  { id: "doctor-sharma", name: "Doctor Sharma", aliases: ["doctor", "dr", "daktar", "doktar", "डॉक्टर", "डाक्टर"], phone: "+919800000003" },
];

const KEY = "contacts";

function isContactList(v: unknown): v is Contact[] {
  return (
    Array.isArray(v) &&
    v.every(
      (c) =>
        c && typeof c === "object" &&
        typeof c.id === "string" && typeof c.name === "string" && typeof c.phone === "string" &&
        Array.isArray(c.aliases) && c.aliases.every((a: unknown) => typeof a === "string"),
    )
  );
}

export function loadContacts(): Contact[] {
  return readJSON<Contact[]>(KEY, DEFAULT_CONTACTS, isContactList);
}

export function saveContacts(contacts: Contact[]): boolean {
  return writeJSON(KEY, contacts);
}
