import { normalizePhoneE164 } from "../engine/phone";
import type { Contact } from "../engine/types";

/**
 * Contacts import from a file the user picks (vCard .vcf or Google Contacts
 * .csv) or from Android Chrome's contact picker. Everything is parsed here in
 * the browser; nothing is uploaded. A web page cannot read the phone's
 * address book by itself, so this is always a one-off copy, never a sync.
 */

/** Total contacts kept in this browser (localStorage stays small and matching stays fast). */
export const MAX_CONTACTS = 2000;
/** Larger files are refused before reading: an address book of 2000 entries is far smaller. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export interface RawContact {
  name: string;
  phones: string[];
}

export interface ImportResult {
  contacts: Contact[];
  imported: number;
  skipped: number;
}

/* ------------------------------------------------------------------ vCard */

/** Unfold RFC 6350 continuation lines and quoted-printable soft breaks (vCard 2.1). */
function unfold(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    const prev = out.length - 1;
    if (prev >= 0 && /^[ \t]/.test(line)) out[prev] += line.slice(1);
    else if (prev >= 0 && /ENCODING=QUOTED-PRINTABLE/i.test(out[prev]) && out[prev].endsWith("=")) out[prev] = out[prev].slice(0, -1) + line;
    else out.push(line);
  }
  return out;
}

function decodeQuotedPrintable(value: string, charset: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const hex = value.slice(i + 1, i + 3);
    if (value[i] === "=" && /^[0-9A-F]{2}$/i.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(value[i]));
    }
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
  }
}

function unescapeValue(v: string): string {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
}

/** Split on separators not escaped with a backslash (vCard N: "Family;Given;Middle;…"). */
function splitUnescaped(v: string, sep: string): string[] {
  const parts: string[] = [];
  let cur = "";
  for (let i = 0; i < v.length; i++) {
    if (v[i] === "\\" && i + 1 < v.length) {
      cur += v[i] + v[i + 1];
      i++;
    } else if (v[i] === sep) {
      parts.push(cur);
      cur = "";
    } else cur += v[i];
  }
  parts.push(cur);
  return parts;
}

export function parseVCard(text: string): RawContact[] {
  const out: RawContact[] = [];
  let card: { fn: string; n: string; org: string; nick: string; phones: string[] } | null = null;
  for (const line of unfold(text)) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const head = line.slice(0, colon);
    const params = head.split(";");
    // "item1.TEL" (Apple) -> "TEL"
    const prop = params[0].replace(/^[^.]*\./, "").toUpperCase();
    let value = line.slice(colon + 1);
    if (prop === "BEGIN" && /^VCARD$/i.test(value.trim())) {
      card = { fn: "", n: "", org: "", nick: "", phones: [] };
      continue;
    }
    if (!card) continue;
    if (prop === "END") {
      const name = card.fn || card.n || card.nick || card.org;
      out.push({ name, phones: card.phones });
      card = null;
      continue;
    }
    if (/ENCODING=QUOTED-PRINTABLE/i.test(head)) {
      const charset = /CHARSET=([^;:]+)/i.exec(head)?.[1] ?? "utf-8";
      value = decodeQuotedPrintable(value, charset);
    }
    switch (prop) {
      case "FN":
        card.fn = unescapeValue(value).trim();
        break;
      case "N": {
        const [family = "", given = "", middle = "", prefix = "", suffix = ""] = splitUnescaped(value, ";").map(unescapeValue);
        card.n = [prefix, given, middle, family, suffix].map((s) => s.trim()).filter(Boolean).join(" ");
        break;
      }
      case "NICKNAME":
        card.nick = unescapeValue(splitUnescaped(value, ",")[0]).trim();
        break;
      case "ORG":
        card.org = unescapeValue(splitUnescaped(value, ";")[0]).trim();
        break;
      case "TEL":
        // vCard 4.0 may write "tel:+91-98765-43210"
        card.phones.push(value.replace(/^tel:/i, "").trim());
        break;
    }
  }
  return out;
}

/* -------------------------------------------------------------------- CSV */

/** RFC 4180: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

/**
 * Google Contacts export (both the current "First Name / Phone 1 - Value"
 * layout and the older "Name / Given Name" one), plus simple name,phone files.
 * Google puts several numbers in one cell separated by " ::: ".
 */
export function parseContactsCsv(text: string): RawContact[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const nameCol = col("name", "display name", "full name");
  const first = col("first name", "given name");
  const middle = col("middle name", "additional name");
  const last = col("last name", "family name");
  const nick = col("nickname");
  const org = col("organization name", "organization 1 - name", "company");
  const phoneCols = header
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => (/phone|mobile|tel/.test(h) && !/label|type/.test(h)) || h === "number")
    .map(({ i }) => i);

  return rows.slice(1).map((r) => {
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const joined = [get(first), get(middle), get(last)].filter(Boolean).join(" ");
    const name = get(nameCol) || joined || get(nick) || get(org);
    const phones = phoneCols.flatMap((i) => get(i).split(/\s*:::\s*/)).filter(Boolean);
    return { name, phones };
  });
}

/* ------------------------------------------------------- contact picker */

interface PickedContact {
  name?: string[];
  tel?: string[];
}

/** Android Chrome's navigator.contacts.select() result. */
export function fromPicker(picked: PickedContact[]): RawContact[] {
  return picked.map((p) => ({ name: (p.name ?? []).find((n) => n?.trim()) ?? "", phones: p.tel ?? [] }));
}

export function contactPickerSupported(): boolean {
  try {
    const n = navigator as Navigator & { contacts?: { select?: unknown } };
    return "contacts" in navigator && !!n.contacts && "select" in n.contacts && typeof n.contacts.select === "function";
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ merge */

function cleanName(name: string): string {
  return name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
}

const idFor = (name: string, n: number) =>
  `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 24)}-${Date.now().toString(36)}-${n.toString(36)}`;

/**
 * Add raw entries to the existing list. Numbers are normalised to E.164 (+91
 * default); entries without a valid number are skipped; a number already in
 * the list merges into that contact (a different name becomes a nickname);
 * nothing beyond MAX_CONTACTS is added.
 */
export function mergeImport(existing: Contact[], raw: RawContact[], max = MAX_CONTACTS): ImportResult {
  const contacts = existing.map((c) => ({ ...c, aliases: [...c.aliases] }));
  const byPhone = new Map<string, Contact>();
  for (const c of contacts) for (const p of [c.phone, ...(c.otherPhones ?? [])]) byPhone.set(p, c);
  let imported = 0;
  let skipped = 0;

  raw.forEach((r, n) => {
    const phones = [...new Set(r.phones.map(normalizePhoneE164).filter((p): p is string => !!p))];
    const name = cleanName(r.name) || (phones[0] ?? "");
    if (!phones.length) return void skipped++;
    const known = phones.map((p) => byPhone.get(p)).find(Boolean);
    if (known) {
      const nameKey = name.toLowerCase();
      if (nameKey !== known.name.toLowerCase() && !known.aliases.some((a) => a.toLowerCase() === nameKey) && known.aliases.length < 5 && !/^\+/.test(name)) {
        known.aliases.push(name.slice(0, 30));
      }
      for (const p of phones) {
        if (!byPhone.has(p) && (known.otherPhones?.length ?? 0) < 4) {
          known.otherPhones = [...(known.otherPhones ?? []), p];
          byPhone.set(p, known);
        }
      }
      return void skipped++;
    }
    if (contacts.length >= max) return void skipped++;
    // Prefer an Indian mobile as the number to dial; keep the rest for display.
    const main = phones.find((p) => /^\+91[6-9]\d{9}$/.test(p)) ?? phones[0];
    const others = phones.filter((p) => p !== main).slice(0, 4);
    const c: Contact = { id: idFor(name, n), name, aliases: [], phone: main, ...(others.length ? { otherPhones: others } : {}) };
    contacts.push(c);
    for (const p of phones) byPhone.set(p, c);
    imported++;
  });

  return { contacts, imported, skipped };
}

/** Pick the parser from the file name or content. */
export function parseContactsFile(name: string, text: string): RawContact[] {
  if (/\.vcf$|\.vcard$/i.test(name) || /BEGIN:VCARD/i.test(text.slice(0, 2000))) return parseVCard(text);
  return parseContactsCsv(text);
}
