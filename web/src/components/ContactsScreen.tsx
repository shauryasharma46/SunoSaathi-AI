import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useLang } from "../i18n";
import { formatPhone, normalizeIndianMobile, RELATION_IDS, isRelationId, type Contact } from "../engine";
import { makeContact } from "../state/contacts";
import {
  contactPickerSupported,
  fromPicker,
  MAX_CONTACTS,
  MAX_IMPORT_BYTES,
  mergeImport,
  parseContactsFile,
  type RawContact,
} from "../state/importContacts";

interface Props {
  contacts: Contact[];
  /** Replace the list; returns false when it could not be stored. */
  onChange: (next: Contact[]) => boolean;
  onClose: () => void;
}

/** File text via FileReader where Blob.text() is missing (older browsers). */
function readText(file: File): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ""));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

/** Rows rendered at once: an imported address book can hold 2000 entries. */
const PAGE = 50;

type PickerNav = Navigator & { contacts: { select: (props: string[], opts: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> } };

/** Add, import, label and remove contacts. Stored only in this browser; demo entries are labelled. */
export function ContactsScreen({ contacts, onChange, onClose }: Props) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [error, setError] = useState("");
  const [badField, setBadField] = useState<"name" | "phone" | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canPick = useMemo(() => contactPickerSupported(), []);

  useEffect(() => headingRef.current?.focus(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    const digits = q.replace(/\D/g, "");
    return contacts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q)) || (digits.length >= 3 && c.phone.includes(digits)),
    );
  }, [contacts, query]);
  const visible = filtered.slice(0, shown);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fail = (field: "name" | "phone", msg: string) => {
      setError(msg);
      setBadField(field);
      (field === "name" ? nameRef : phoneRef).current?.focus();
    };
    if (!name.trim()) return fail("name", t.contacts.nameRequired);
    const normalized = normalizeIndianMobile(phone);
    if (!normalized) return fail("phone", t.contacts.invalidPhone);
    if (contacts.length >= MAX_CONTACTS) {
      setError(t.contacts.limit(MAX_CONTACTS));
      return;
    }
    const c = makeContact(name, normalized, nick);
    if (!onChange([...contacts, c])) {
      setError(t.contacts.saveFailed);
      return;
    }
    setNotice(t.contacts.added(c.name));
    setError("");
    setBadField(null);
    setName("");
    setPhone("");
    setNick("");
  };

  const applyImport = (raw: RawContact[]) => {
    if (!raw.length) return setImportNotice(t.contacts.importNothing);
    const r = mergeImport(contacts, raw);
    if (!onChange(r.contacts)) return setImportNotice(t.contacts.saveFailed);
    const full = r.contacts.length >= MAX_CONTACTS ? ` ${t.contacts.limit(MAX_CONTACTS)}` : "";
    setImportNotice(t.contacts.imported(r.imported, r.skipped) + full);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) return setImportNotice(t.contacts.importTooBig);
    setBusy(true);
    try {
      applyImport(parseContactsFile(file.name, await readText(file)));
    } catch {
      setImportNotice(t.contacts.importFailed);
    } finally {
      setBusy(false);
    }
  };

  const pickFromPhone = async () => {
    try {
      const picked = await (navigator as PickerNav).contacts.select(["name", "tel"], { multiple: true });
      if (!picked?.length) return setImportNotice(t.contacts.pickFailed);
      applyImport(fromPicker(picked));
    } catch {
      setImportNotice(t.contacts.pickFailed);
    }
  };

  const setRelation = (id: string, value: string) => {
    onChange(contacts.map((c) => (c.id === id ? { ...c, relation: isRelationId(value) ? value : undefined } : c)));
  };

  const remove = (id: string) => onChange(contacts.filter((c) => c.id !== id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contacts-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-bg"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="contacts-title" ref={headingRef} tabIndex={-1} className="min-w-0 break-words text-3xl font-bold">
            {t.contacts.title}
          </h2>
          <button type="button" onClick={onClose} className="min-h-[3.5rem] rounded-2xl px-5 text-lg font-semibold ring-2 ring-line">
            {t.contacts.close}
          </button>
        </div>
        <p className="rounded-2xl bg-surface p-4 text-base ring-1 ring-line">{t.contacts.privacy}</p>

        <section aria-labelledby="import-title" className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
          <h3 id="import-title" className="text-xl font-bold">
            {t.contacts.importTitle}
          </h3>
          <p className="text-base text-muted" id="import-hint">
            {t.contacts.importHint}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".vcf,.vcard,.csv,text/vcard,text/x-vcard,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="import-file"
            onChange={onFile}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            aria-describedby="import-hint"
            className="min-h-[3.5rem] rounded-2xl bg-brand px-4 text-lg font-bold text-brand-ink disabled:opacity-60"
          >
            {t.contacts.importButton}
          </button>
          {canPick ? (
            <button type="button" onClick={pickFromPhone} className="min-h-[3.5rem] rounded-2xl px-4 text-lg font-semibold ring-2 ring-line">
              {t.contacts.pickPhone}
            </button>
          ) : (
            <p className="text-sm text-muted" data-testid="pick-unsupported">
              {t.contacts.pickUnsupported}
            </p>
          )}
          <p role="status" className="font-semibold text-ok" data-testid="import-status">
            {importNotice}
          </p>
        </section>

        {contacts.length > 10 && (
          <label className="flex flex-col gap-1 text-lg font-semibold">
            {t.contacts.search}
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(PAGE);
              }}
              className="min-h-[3.25rem] rounded-xl bg-bg px-3 font-normal ring-2 ring-muted"
            />
          </label>
        )}
        <p className="text-base text-muted" aria-live="polite">
          {query ? `${filtered.length} / ${t.contacts.count(contacts.length)}` : t.contacts.count(contacts.length)}
        </p>

        <ul className="flex flex-col gap-2" aria-label={t.contacts.title}>
          {visible.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
              <div className="min-w-0 flex-[1_1_12rem]">
                <p className="break-words text-lg font-bold">
                  {c.name}{" "}
                  {c.demo && <span className="ml-1 rounded-md bg-warn px-2 py-0.5 text-xs font-bold uppercase text-black">{t.labels.demo}</span>}
                </p>
                <p className="tabular-nums text-muted">{formatPhone(c.phone)}</p>
                {c.otherPhones?.length ? (
                  <p className="text-sm tabular-nums text-muted">
                    {t.contacts.otherNumbers}: {c.otherPhones.map(formatPhone).join(", ")}
                  </p>
                ) : null}
                {c.aliases.length > 0 && <p className="break-words text-sm text-muted">{c.aliases.join(", ")}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  {t.contacts.relation}
                  <select
                    value={c.relation ?? ""}
                    onChange={(e) => setRelation(c.id, e.target.value)}
                    aria-label={`${t.contacts.relation}: ${c.name}`}
                    className="min-h-[3rem] rounded-xl bg-bg px-2 text-base font-normal ring-2 ring-muted"
                  >
                    <option value="">{t.contacts.relationNone}</option>
                    {RELATION_IDS.map((r) => (
                      <option key={r} value={r}>
                        {t.contacts.relations[r]}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={() => remove(c.id)} className="min-h-[3rem] shrink-0 rounded-xl px-3 font-semibold ring-1 ring-line" aria-label={`${t.contacts.remove}: ${c.name}`}>
                  {t.contacts.remove}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {query && filtered.length === 0 && <p className="text-lg">{t.contacts.noMatch}</p>}
        {filtered.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="min-h-[3.5rem] rounded-2xl px-4 text-lg font-semibold ring-2 ring-line">
            {t.contacts.showMore(filtered.length - shown)}
          </button>
        )}

        <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line" noValidate>
          <h3 className="text-xl font-bold">{t.contacts.add}</h3>
          <label className="flex flex-col gap-1 text-lg font-semibold">
            {t.contacts.name}
            <input
              ref={nameRef}
              aria-invalid={badField === "name" || undefined}
              aria-describedby={badField === "name" ? "contact-error" : undefined}
              value={name}
              onChange={(e) => setName(e.target.value)} maxLength={40} className="min-h-[3.25rem] rounded-xl bg-bg px-3 font-normal ring-2 ring-muted" />
          </label>
          <label className="flex flex-col gap-1 text-lg font-semibold">
            {t.contacts.phone}
            <input
              ref={phoneRef}
              aria-invalid={badField === "phone" || undefined}
              aria-describedby={badField === "phone" ? "contact-error" : undefined}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              maxLength={16}
              className="min-h-[3.25rem] rounded-xl bg-bg px-3 font-normal tabular-nums ring-2 ring-muted"
            />
          </label>
          <label className="flex flex-col gap-1 text-lg font-semibold">
            {t.contacts.nickname}
            <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={80} className="min-h-[3.25rem] rounded-xl bg-bg px-3 font-normal ring-2 ring-muted" />
            <span className="text-sm font-normal text-muted">{t.contacts.nicknameHint}</span>
          </label>
          <p id="contact-error" role="alert" className="min-h-[1.5rem] font-semibold text-red-700">
            {error}
          </p>
          <button type="submit" className="min-h-[3.5rem] rounded-2xl bg-brand text-lg font-bold text-brand-ink">
            {t.contacts.save}
          </button>
          <p role="status" className="text-ok">
            {notice}
          </p>
        </form>
      </div>
    </div>
  );
}
