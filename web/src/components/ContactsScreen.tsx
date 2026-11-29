import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLang } from "../i18n";
import { formatPhone, normalizeIndianMobile, type Contact } from "../engine";
import { makeContact } from "../state/contacts";

interface Props {
  contacts: Contact[];
  onAdd: (c: Contact) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Add / remove contacts. Stored only in this browser; demo entries are labelled. */
export function ContactsScreen({ contacts, onAdd, onRemove, onClose }: Props) {
  const { t } = useLang();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [error, setError] = useState("");
  const [badField, setBadField] = useState<"name" | "phone" | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus(), []);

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
    const c = makeContact(name, normalized, nick);
    onAdd(c);
    setNotice(t.contacts.added(c.name));
    setError("");
    setBadField(null);
    setName("");
    setPhone("");
    setNick("");
  };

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

        <ul className="flex flex-col gap-2" aria-label={t.contacts.title}>
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
              <div className="min-w-0">
                <p className="text-lg font-bold">
                  {c.name}{" "}
                  {c.demo && <span className="ml-1 rounded-md bg-warn px-2 py-0.5 text-xs font-bold uppercase text-black">{t.labels.demo}</span>}
                </p>
                <p className="tabular-nums text-muted">{formatPhone(c.phone)}</p>
                {c.aliases.length > 0 && <p className="text-sm text-muted">{c.aliases.join(", ")}</p>}
              </div>
              <button type="button" onClick={() => onRemove(c.id)} className="min-h-[3rem] shrink-0 rounded-xl px-3 font-semibold ring-1 ring-line" aria-label={`${t.contacts.remove}: ${c.name}`}>
                {t.contacts.remove}
              </button>
            </li>
          ))}
        </ul>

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
