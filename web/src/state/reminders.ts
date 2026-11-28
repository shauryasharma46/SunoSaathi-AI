import { readJSON, writeJSON } from "./storage";

export interface Reminder {
  id: string;
  /** ISO timestamp. */
  time: string;
  text: string;
  fired: boolean;
}

const KEY = "reminders";

function isReminderList(v: unknown): v is Reminder[] {
  return (
    Array.isArray(v) &&
    v.every((r) => r && typeof r.id === "string" && typeof r.time === "string" && typeof r.text === "string" && typeof r.fired === "boolean")
  );
}

export function loadReminders(): Reminder[] {
  return readJSON<Reminder[]>(KEY, [], isReminderList);
}

export function saveReminders(list: Reminder[]): boolean {
  return writeJSON(KEY, list);
}

/**
 * Save, then read back from storage. Returns the stored reminder only if the
 * read-back finds it: the UI says "reminder set" only in that case.
 */
export function addReminder(time: string, text: string): Reminder | null {
  const reminder: Reminder = { id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, time, text: text.slice(0, 120), fired: false };
  const list = [...loadReminders(), reminder].sort((a, b) => a.time.localeCompare(b.time));
  if (!saveReminders(list)) return null;
  return loadReminders().find((r) => r.id === reminder.id) ?? null;
}

export function upcoming(list: Reminder[], now: Date): Reminder[] {
  return list.filter((r) => !r.fired || new Date(r.time) > now).sort((a, b) => a.time.localeCompare(b.time));
}

export function dueReminders(list: Reminder[], now: Date): Reminder[] {
  return list.filter((r) => !r.fired && new Date(r.time) <= now);
}
