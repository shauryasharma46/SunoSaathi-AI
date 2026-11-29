import { describe, it, expect, beforeEach } from "vitest";
import { fromPicker, MAX_CONTACTS, mergeImport, parseContactsCsv, parseContactsFile, parseCsvRows, parseVCard } from "./importContacts";
import { normalizePhoneE164 } from "../engine/phone";
import { findContact, parseCommand, type Contact } from "../engine";
import { DEFAULT_CONTACTS, loadContacts, upsertContact } from "./contacts";
import { STRINGS, LANGUAGES } from "../i18n";

import sampleVcf from "./__fixtures__/sample.vcf?raw";
import googleCsv from "./__fixtures__/google.csv?raw";
import googleOldCsv from "./__fixtures__/google-old.csv?raw";

const FIXTURES: Record<string, string> = { "sample.vcf": sampleVcf, "google.csv": googleCsv, "google-old.csv": googleOldCsv };
const fixture = (name: string) => FIXTURES[name];

describe("phone numbers -> E.164 (+91 default)", () => {
  it.each([
    ["+91 98765 43210", "+919876543210"],
    ["098765 43210", "+919876543210"],
    ["98765-43210", "+919876543210"],
    ["(987) 654-3210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["0091 98765 43210", "+919876543210"],
    ["९८७६५४३२१०", "+919876543210"],
    ["0751-2345678", "+917512345678"], // landline with STD code
    ["+44 20 7946 0958", "+442079460958"],
    ["+1 (415) 555-0100 ext. 22", "+14155550100"],
  ])("%s -> %s", (raw, e164) => expect(normalizePhoneE164(raw)).toBe(e164));

  it.each(["", "100", "112", "1800 123 4567", "12345", "5876543210", "not a number", "+91 12345"])("rejects %j", (raw) => {
    expect(normalizePhoneE164(raw)).toBeNull();
  });
});

describe("vCard", () => {
  const cards = parseVCard(fixture("sample.vcf"));

  it("reads every card, unfolding folded lines and quoted-printable Devanagari (vCard 2.1)", () => {
    expect(cards.map((c) => c.name)).toEqual([
      "Rahul Verma",
      "Doctor Mehta (Clinic Gwalior)",
      "सुनीता शर्मा",
      "Papa",
      "No Number Person",
      "Rahul Office",
      "Bank Helpline",
      "Cousin London",
    ]);
  });

  it("keeps every phone of a contact, including item1.TEL and vCard 4.0 tel: URIs", () => {
    expect(cards[0].phones).toEqual(["+91 98765 43210", "0751-2345678"]);
    expect(cards[1].phones).toEqual(["098765-11111"]);
    expect(cards[3].phones).toEqual(["+91-98765-33333"]);
    expect(cards[4].phones).toEqual([]);
  });

  it("falls back to N, then NICKNAME, then ORG for the name; unescapes \\, and \\;", () => {
    const [c] = parseVCard("BEGIN:VCARD\nVERSION:3.0\nN:Sharma;Ramesh;Kumar;Dr.;\nTEL:9876500001\nEND:VCARD");
    expect(c.name).toBe("Dr. Ramesh Kumar Sharma");
    expect(parseVCard("BEGIN:VCARD\nNICKNAME:Golu,Chhotu\nTEL:9876500002\nEND:VCARD")[0].name).toBe("Golu");
    expect(parseVCard("BEGIN:VCARD\nORG:City Hospital\\, Gwalior;OPD\nTEL:9876500003\nEND:VCARD")[0].name).toBe("City Hospital, Gwalior");
  });

  it("import: X imported, Y skipped; duplicates by number merge; junk numbers are skipped", () => {
    const r = mergeImport([], cards);
    expect(r.imported).toBe(5);
    expect(r.skipped).toBe(3); // no number, duplicate of Rahul, toll-free
    const rahul = r.contacts.find((c) => c.name === "Rahul Verma")!;
    expect(rahul.phone).toBe("+919876543210");
    expect(rahul.otherPhones).toEqual(["+917512345678"]);
    expect(rahul.aliases).toEqual(["Rahul Office"]);
    expect(r.contacts.find((c) => c.name === "सुनीता शर्मा")!.phone).toBe("+919876522222");
    expect(r.contacts.find((c) => c.name === "Cousin London")!.phone).toBe("+442079460958");
  });
});

describe("Google Contacts CSV", () => {
  it("parses quotes, doubled quotes and newlines inside a field", () => {
    expect(parseCsvRows('a,"b, c","say ""hi""\nthere"\r\n1,2,3')).toEqual([
      ["a", "b, c", 'say "hi"\nthere'],
      ["1", "2", "3"],
    ]);
  });

  it("current export: First/Last name, several numbers in one cell (:::), Devanagari digits", () => {
    const raw = parseContactsCsv(fixture("google.csv"));
    expect(raw.map((c) => c.name)).toEqual(["Sunil Kumar", "Gupta, Anil", "अनीता", "Golu", "Nobody", "Sunil Duplicate"]);
    expect(raw[0].phones).toEqual(["+91 98765 44444", "98765 55555", "0751 2345679"]);
    const r = mergeImport([], raw);
    expect([r.imported, r.skipped]).toEqual([4, 2]);
    expect(r.contacts.find((c) => c.name === "अनीता")!.phone).toBe("+919876577777");
    expect(r.contacts.find((c) => c.name === "Sunil Kumar")!.otherPhones).toEqual(["+919876555555", "+917512345679"]);
  });

  it("older export with Name / Given Name / Phone 1 - Type", () => {
    const raw = parseContactsFile("contacts.csv", fixture("google-old.csv"));
    expect(raw).toEqual([{ name: "Meena Devi", phones: ["98765 99999"] }]);
  });

  it("picks the parser from the extension or the content", () => {
    expect(parseContactsFile("x.txt", "BEGIN:VCARD\nFN:A\nTEL:9876500009\nEND:VCARD")[0].name).toBe("A");
    expect(parseContactsFile("x.csv", "Name,Phone\nB,9876500010")[0]).toEqual({ name: "B", phones: ["9876500010"] });
  });
});

describe("merge rules", () => {
  it("a number already saved is not added twice, and existing contacts are kept", () => {
    const r = mergeImport(DEFAULT_CONTACTS, [{ name: "Chhotu", phones: ["+91 98000 00002"] }, { name: "New", phones: ["9876500011"] }]);
    expect(r.contacts).toHaveLength(DEFAULT_CONTACTS.length + 1);
    expect([r.imported, r.skipped]).toEqual([1, 1]);
    expect(r.contacts[1].aliases).toContain("Chhotu");
    expect(DEFAULT_CONTACTS[1].aliases).not.toContain("Chhotu"); // input not mutated
  });

  it(`never stores more than the cap (${MAX_CONTACTS} by default)`, () => {
    const raw = Array.from({ length: 30 }, (_, i) => ({ name: `P${i}`, phones: [`98765${String(i).padStart(5, "0")}`] }));
    const r = mergeImport([], raw, 20);
    expect(r.contacts).toHaveLength(20);
    expect([r.imported, r.skipped]).toEqual([20, 10]);
  });

  it("2000 contacts import and match quickly", () => {
    const raw = Array.from({ length: MAX_CONTACTS + 100 }, (_, i) => ({ name: `Person ${i}`, phones: [`9${String(i).padStart(9, "0")}`] }));
    const t0 = performance.now();
    const r = mergeImport([], raw);
    const list = [...r.contacts, { id: "x", name: "Zorawar", aliases: [], phone: "+919999999999" }];
    findContact("Zorawar", list); // warm the key cache
    const t1 = performance.now();
    for (let i = 0; i < 5; i++) expect(findContact("Zorawar", list).contact?.name).toBe("Zorawar");
    expect(r.contacts).toHaveLength(MAX_CONTACTS);
    expect(performance.now() - t1).toBeLessThan(500);
    expect(t1 - t0).toBeLessThan(3000);
  });

  it("Android contact picker results go through the same merge", () => {
    const raw = fromPicker([{ name: ["Rani"], tel: ["+91 98765 12121", "98765 12121"] }, { name: [], tel: ["12"] }]);
    const r = mergeImport([], raw);
    expect([r.imported, r.skipped]).toEqual([1, 1]);
    expect(r.contacts[0]).toMatchObject({ name: "Rani", phone: "+919876512121" });
    expect(r.contacts[0].otherPhones).toBeUndefined();
  });
});

describe("voice matching with imported contacts", () => {
  const imported = mergeImport([], parseVCard(fixture("sample.vcf"))).contacts;
  const parse = (text: string, contacts: Contact[]) => parseCommand(text, { contacts, now: new Date("2026-11-29T10:00:00"), uiLang: "hinglish" });

  it("a Devanagari name is found when said in Roman, and vice versa", () => {
    expect(findContact("Sunita", imported).contact?.name).toBe("सुनीता शर्मा");
    expect(findContact("राहुल", imported).contact?.name).toBe("Rahul Verma");
  });

  it("strict fuzzy matching still asks 'Did you mean'", () => {
    const o = parse("Rahil ko call karo", imported);
    expect(o.meta.contactMatch).toBe("fuzzy");
    expect(o.result.confidence).toBeLessThan(0.6);
  });

  it("both words of a full name beat a contact sharing only the first name", () => {
    const list = mergeImport(imported, [{ name: "Rahul Sharma", phones: ["9876500020"] }]).contacts;
    expect(parse("Rahul Sharma ko call karo", list).result.contact).toBe("Rahul Sharma");
    expect(parse("Rahul ko call karo", list).meta.contactMatch).toBe("ambiguous");
  });

  it("a relation label set by the user works by voice: papa, mummy, bete, bhai", () => {
    const labelled = imported.map((c) =>
      c.name === "Cousin London" ? { ...c, relation: "brother" as const } : c.name.startsWith("सुनीता") ? { ...c, relation: "mother" as const } : c.name === "Rahul Verma" ? { ...c, relation: "son" as const } : c,
    );
    expect(parse("mummy ko call karo", labelled).result.contact).toBe("सुनीता शर्मा");
    expect(parse("मम्मी को फोन लगाओ", labelled).result.contact).toBe("सुनीता शर्मा");
    expect(parse("mere bete ko call karo", labelled).result.contact).toBe("Rahul Verma");
    expect(parse("bhai ko call karo", labelled).result.contact).toBe("Cousin London");
    // A name still beats a relation word used as politeness: "bhai, Rahul ko call karo".
    expect(parse("bhai Rahul ko call karo", labelled).result.contact).toBe("Rahul Verma");
    // Without the label, "papa" does not match anyone except a contact named Papa.
    expect(parse("papa ko call karo", labelled).result.contact).toBe("Papa");
  });
});

describe("save by voice (storage)", () => {
  beforeEach(() => localStorage.clear());

  it("adds a new contact and reads it back; the same name gets the new number", () => {
    const a = upsertContact(DEFAULT_CONTACTS, "Meena", "+919876500030");
    expect(a.saved).toBe(true);
    expect(loadContacts().some((c) => c.name === "Meena" && c.phone === "+919876500030")).toBe(true);
    const b = upsertContact(a.contacts, "rahul", "+919876500031");
    expect(b.contacts.filter((c) => c.name === "Rahul")).toHaveLength(1);
    expect(b.contact).toMatchObject({ name: "Rahul", phone: "+919876500031", relation: "son" });
    expect(b.contact.demo).toBeUndefined();
  });

  it("stored contacts with a relation and extra numbers survive a reload; bad relation values are rejected", () => {
    upsertContact([], "Papa", "+919876500032", "father");
    expect(loadContacts()[0]).toMatchObject({ name: "Papa", relation: "father" });
    localStorage.setItem("sunosaathi:contacts", JSON.stringify([{ id: "a", name: "A", aliases: [], phone: "+91", relation: "boss" }]));
    expect(loadContacts()).toEqual(DEFAULT_CONTACTS);
  });
});

describe("honest import wording", () => {
  it.each(LANGUAGES)("%s never says contacts were synced", (lang) => {
    const c = STRINGS[lang].contacts;
    for (const s of [c.imported(3, 1), c.importHint, c.pickUnsupported, c.privacy, c.importTitle]) {
      expect(s).not.toMatch(/sync|सिंक/i);
    }
  });

  it("Hinglish says 'X contacts import hue'", () => {
    expect(STRINGS.hinglish.contacts.imported(12, 3)).toMatch(/^12 contacts import hue, 3 chhod diye/);
  });
});
