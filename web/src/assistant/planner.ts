import {
  CLARIFY_THRESHOLD,
  findContact,
  formatPhone,
  parseCommand,
  parsePhoneText,
  siteById,
  type Contact,
  type ParseOutcome,
} from "../engine";
import type { Lang, ModeName, Strings } from "../i18n/types";
import { googleUrl, mapsUrl, smsUrl, spotifyArtistUrl, spotifyUrl, telUrl, whatsappHomeUrl, whatsappUrl, youtubeUrl, youtubeWatchUrl } from "../actions/links";
import { matchYoutubeVideo } from "../data/youtubeVideos";
import { matchSpotifyArtist } from "../data/spotifyArtists";
import type { Reminder } from "../state/reminders";

/* ------------------------------------------------------------------ types */

export interface Recipient {
  name: string;
  phone: string;
  contactId: string | null;
}

/** Sensitive tasks: each one ends in a full-screen confirmation. */
export type Task =
  | { type: "call"; to?: Recipient; heardName?: string }
  | { type: "whatsapp"; to?: Recipient; heardName?: string; message?: string }
  | { type: "sms"; to?: Recipient; heardName?: string; message?: string }
  | { type: "emergency" }
  | { type: "reminder"; time?: string; what?: string }
  /** Save a number in this browser's contacts. `replaces` is the old number of a same-name contact. */
  | { type: "save_contact"; name?: string; phone?: string; replaces?: string };

export type Ask = "contactName" | "recipient" | "number" | "guess" | "message" | "time" | "youtube" | "google" | "maps";

export interface Pending {
  ask: Ask;
  task?: Task;
  /** Retries used for this question. We ask again at most once. */
  tries: number;
  guess?: Contact;
}

export interface QuickOpen {
  label: string;
  url: string;
  status: string;
}

export type Plan =
  | { kind: "ask"; understood: string; question: string; pending: Pending; options?: Contact[]; quick?: QuickOpen }
  | { kind: "confirm"; understood: string; task: Task }
  | { kind: "open"; understood: string; url: string; status: string }
  | { kind: "say"; understood: string; text: string; examples?: string[]; showReminders?: boolean }
  | { kind: "mode"; understood: string; mode: ModeName; text: string }
  | { kind: "brightness"; understood: string; direction: "up" | "down"; text: string };

export interface PlanContext {
  t: Strings;
  lang: Lang;
  contacts: Contact[];
  now: Date;
  mobile: boolean;
  reminders: Reminder[];
  /** Simple (elderly) mode: shorter replies. */
  simple?: boolean;
}

/* ---------------------------------------------------------------- helpers */

const fromContact = (c: Contact): Recipient => ({ name: c.name, phone: c.phone, contactId: c.id });
const fromPhone = (phone: string, name?: string): Recipient => ({ name: name ?? formatPhone(phone), phone, contactId: null });

export function understoodFor(task: Task, t: Strings): string {
  const who = "to" in task ? task.to?.name ?? task.heardName ?? "?" : "?";
  switch (task.type) {
    case "call":
      return t.understood.call(who);
    case "whatsapp":
      return t.understood.whatsapp(who);
    case "sms":
      return t.understood.sms(who);
    case "emergency":
      return t.understood.emergency;
    case "reminder":
      return t.understood.reminder;
    case "save_contact":
      return t.understood.saveContact(task.name ?? "?");
  }
}

/** Ask for the next missing slot, or confirm when the task is complete. */
export function planTask(task: Task, ctx: PlanContext, prefix = ""): Plan {
  const { t, contacts } = ctx;
  const understood = understoodFor(task, t);
  const ask = (a: Ask, question: string, options?: Contact[]): Plan => ({
    kind: "ask",
    understood,
    question: (prefix + question).trim(),
    pending: { ask: a, task, tries: 0 },
    options,
  });

  switch (task.type) {
    case "call":
    case "whatsapp":
    case "sms": {
      if (!task.to) {
        if (task.heardName) return ask("number", `${t.ask.notSaved(task.heardName)} ${t.ask.numberFor(task.heardName)}`);
        return ask("recipient", task.type === "call" ? t.ask.whoCall : t.ask.whoMessage, contacts);
      }
      if (task.type !== "call" && !task.message) return ask("message", t.ask.message(task.to.name));
      return { kind: "confirm", understood, task };
    }
    case "emergency":
      return { kind: "confirm", understood, task };
    case "reminder":
      if (!task.time) return ask("time", t.ask.time);
      return { kind: "confirm", understood, task };
    case "save_contact": {
      if (!task.name) return ask("contactName", t.ask.saveName);
      if (!task.phone) return ask("number", t.ask.numberFor(task.name));
      const same = contacts.find((c) => c.name.toLowerCase() === task.name!.toLowerCase());
      if (same && same.phone === task.phone) return { kind: "say", understood, text: t.result.contactExists(same.name) };
      return { kind: "confirm", understood, task: { ...task, replaces: same?.phone } };
    }
  }
}

/* ------------------------------------------------------------- first plan */

/** Read the pending reminders back (answered locally, never invented). */
export function remindersSummary({ t, now, reminders }: PlanContext): Plan {
  const list = reminders.filter((x) => !x.fired);
  const text = list.length
    ? `${t.result.remindersCount(list.length)} ${list.map((x) => `${t.when(new Date(x.time), now)} — ${x.text}`).join("; ")}`
    : t.result.remindersNone;
  return { kind: "say", understood: t.understood.reminders, text, showReminders: true };
}

export function plan(o: ParseOutcome, ctx: PlanContext): Plan {
  const { t, contacts, now, mobile } = ctx;
  const { result, meta } = o;
  const r = t.result;
  const u = t.understood;

  const personTask = (type: "call" | "whatsapp" | "sms"): Plan => {
    const message = result.message ?? undefined;
    if (meta.phone) return planTask({ type, to: fromPhone(meta.phone), message } as Task, ctx);
    const contact = contacts.find((c) => c.id === meta.contactId);
    // Judge the contact by its own match, not the overall confidence (which is low when only the message is missing).
    const sure = meta.contactMatch === "name" || meta.contactMatch === "alias" || (type === "call" && result.confidence >= CLARIFY_THRESHOLD);
    if (contact && sure) return planTask({ type, to: fromContact(contact), message } as Task, ctx);
    if (contact && meta.contactMatch === "fuzzy") {
      const task = { type, heardName: meta.spokenName ?? undefined, message } as Task;
      return {
        kind: "ask",
        understood: understoodFor({ ...task, to: fromContact(contact) } as Task, t),
        question: t.ask.didYouMean(contact.name),
        pending: { ask: "guess", task, tries: 0, guess: contact },
        options: [contact],
      };
    }
    if (meta.contactMatch === "ambiguous") {
      const options = contacts.filter((c) => meta.candidateIds.includes(c.id));
      return planTask({ type, message } as Task, { ...ctx, contacts: options });
    }
    return planTask({ type, heardName: meta.spokenName ?? undefined, message } as Task, ctx);
  };

  switch (result.intent) {
    case "call":
      return personTask("call");
    case "whatsapp_message":
      return personTask("whatsapp");
    case "send_sms":
      return personTask("sms");
    case "emergency_call":
      return planTask({ type: "emergency" }, ctx);
    case "set_reminder":
      return planTask({ type: "reminder", time: result.time ?? undefined, what: result.message ?? undefined }, ctx);

    case "list_reminders":
      return remindersSummary(ctx);

    case "save_contact":
      return planTask({ type: "save_contact", name: result.contact ?? undefined, phone: meta.phone ?? undefined }, ctx);

    case "open_youtube":
      return youtubePlan(result.query, t);

    case "open_spotify":
      return spotifyPlan(result.query, t);

    case "open_whatsapp":
      return result.query === "status"
        ? { kind: "open", understood: u.whatsappStatus, url: whatsappHomeUrl(mobile), status: r.whatsappStatus }
        : { kind: "open", understood: u.whatsappOpen, url: whatsappHomeUrl(mobile), status: r.opened("WhatsApp") };

    case "open_site": {
      const site = meta.site ? siteById(meta.site) : undefined;
      if (site && (site.id === "shorts" || site.id === "reels" || site.id === "instagram")) return openSite(site.id, ctx);
      if (site) return { kind: "open", understood: u.site(site.name), url: site.url, status: r.opened(site.name) };
      const name = result.query ?? "";
      return { kind: "open", understood: u.site(name), url: googleUrl(name), status: r.siteFallback(name) };
    }

    case "google_search":
      if (!result.query) return { kind: "ask", understood: u.google("…"), question: t.ask.google, pending: { ask: "google", tries: 0 } };
      if (meta.source === "question") return { kind: "open", understood: u.question, url: googleUrl(result.query), status: r.question };
      return { kind: "open", understood: u.google(result.query), url: googleUrl(result.query), status: r.google(result.query) };

    case "maps_directions":
      if (!result.query) return { kind: "ask", understood: u.maps(null), question: t.ask.maps, pending: { ask: "maps", tries: 0 } };
      return { kind: "open", understood: u.maps(result.query), url: mapsUrl(result.query), status: r.maps(result.query) };

    case "ask_time":
      return { kind: "say", understood: u.time, text: r.timeNow(now) };
    case "ask_date":
      return { kind: "say", understood: u.date, text: r.dateToday(now) };
    case "help":
      return { kind: "say", understood: u.help, text: ctx.simple ? t.modes.helpShort : r.help, examples: [...r.examples] };

    case "change_mode":
      return result.query === "voice"
        ? { kind: "mode", understood: u.voice, mode: "voice", text: r.voiceOn }
        : { kind: "mode", understood: u.captions, mode: "captions", text: r.captionsOn };

    case "set_brightness":
      return result.query === "up"
        ? { kind: "brightness", understood: u.bright, direction: "up", text: r.bright }
        : { kind: "brightness", understood: u.dim, direction: "down", text: r.dim };

    case "confirm_yes":
    case "confirm_no":
      return { kind: "say", understood: u.answer, text: r.nothingToConfirm };

    case "unknown":
    default:
      return { kind: "say", understood: u.unknown, text: r.unknown, examples: [...r.examples] };
  }
}

/* ------------------------------------------------- tile / button starters */

/** Bottom-bar buttons and other one-tap starts. */
export type Starter =
  | "call" | "whatsapp" | "youtube" | "shorts" | "reels" | "google" | "reminder" | "emergency"
  | "sms" | "message" | "maps" | "instagram" | "status";

/** One-tap opens: same plans the voice commands produce, so wording is identical. */
function openSite(id: "shorts" | "reels" | "instagram", { t }: PlanContext): Plan {
  const site = siteById(id)!;
  const status = id === "reels" ? t.result.reels : id === "shorts" ? t.result.shorts : t.result.opened(site.name);
  return { kind: "open", understood: t.understood.site(site.name), url: site.url, status };
}

export function startFlow(kind: Starter, ctx: PlanContext): Plan {
  const { t, mobile } = ctx;
  switch (kind) {
    case "call":
    case "sms":
      return planTask({ type: kind }, ctx);
    case "message":
      return planTask({ type: "whatsapp" }, ctx);
    case "whatsapp":
      return { kind: "open", understood: t.understood.whatsappOpen, url: whatsappHomeUrl(mobile), status: t.result.opened("WhatsApp") };
    case "status":
      return { kind: "open", understood: t.understood.whatsappStatus, url: whatsappHomeUrl(mobile), status: t.result.whatsappStatus };
    case "youtube":
      return { kind: "open", understood: t.understood.youtube(null), url: youtubeUrl(null), status: t.result.opened("YouTube") };
    case "shorts":
    case "reels":
    case "instagram":
      return openSite(kind, ctx);
    case "reminder":
      return planTask({ type: "reminder" }, ctx);
    case "emergency":
      return planTask({ type: "emergency" }, ctx);
    case "google":
      return {
        kind: "ask",
        understood: t.understood.google("…"),
        question: t.ask.google,
        pending: { ask: "google", tries: 0 },
        quick: { label: t.ask.googleHome, url: siteById("google")!.url, status: t.result.opened("Google") },
      };
    case "maps":
      return { kind: "ask", understood: t.understood.maps(null), question: t.ask.maps, pending: { ask: "maps", tries: 0 } };
  }
}

/* --------------------------------------------------- answers to questions */

const STRONG = 0.9;
const STRONG_EXCLUDED = new Set(["unknown", "confirm_yes", "confirm_no"]);

/**
 * Handle the user's reply to a question. Returns null when the reply is
 * clearly a brand-new command (the caller then plans it from scratch).
 */
export function answer(text: string, pending: Pending, ctx: PlanContext): Plan | null {
  const { t, contacts, now, lang } = ctx;
  const parsed = parseCommand(text, { contacts, now, uiLang: lang });
  const intent = parsed.result.intent;
  const cancelled: Plan = { kind: "say", understood: t.understood.answer, text: t.result.cancelled };
  if (intent === "confirm_no") return cancelled;

  const freeText = pending.ask === "message" || pending.ask === "youtube" || pending.ask === "google" || pending.ask === "maps";
  const isNewCommand = parsed.result.confidence >= STRONG && !STRONG_EXCLUDED.has(intent) && parsed.meta.source !== "question";
  if (!freeText && isNewCommand) return null;

  const task = pending.task;
  const retry = (question: string): Plan =>
    pending.tries < 1 && task
      ? { kind: "ask", understood: understoodFor(task, t), question, pending: { ...pending, tries: pending.tries + 1 } }
      : { kind: "say", understood: t.understood.answer, text: t.result.gaveUp };

  switch (pending.ask) {
    case "recipient": {
      if (!task || task.type === "emergency" || task.type === "reminder" || task.type === "save_contact") return null;
      const phone = parsePhoneText(text);
      if (phone) return planTask({ ...task, to: fromPhone(phone) } as Task, ctx);
      const m = findContact(text, contacts);
      if (m.contact && (m.kind === "name" || m.kind === "alias")) return planTask({ ...task, to: fromContact(m.contact) } as Task, ctx);
      if (m.contact && m.kind === "fuzzy") {
        return {
          kind: "ask",
          understood: understoodFor({ ...task, to: fromContact(m.contact) } as Task, t),
          question: t.ask.didYouMean(m.contact.name),
          pending: { ask: "guess", task: { ...task, heardName: m.spoken ?? text } as Task, tries: 0, guess: m.contact },
          options: [m.contact],
        };
      }
      const heard = (m.spoken ?? text).trim().slice(0, 40);
      return planTask({ ...task, heardName: heard } as Task, ctx);
    }

    case "guess": {
      if (!task) return null;
      if (intent === "confirm_yes" && pending.guess) return planTask({ ...task, to: fromContact(pending.guess) } as Task, ctx);
      return answer(text, { ...pending, ask: "recipient" }, ctx);
    }

    case "contactName": {
      if (!task || task.type !== "save_contact") return null;
      const name = text.trim().replace(/\s+/g, " ").slice(0, 40);
      return name ? planTask({ ...task, name }, ctx) : retry(t.ask.saveName);
    }

    case "number": {
      if (!task) return null;
      const phone = parsePhoneText(text);
      if (task.type === "save_contact") return phone ? planTask({ ...task, phone }, ctx) : retry(t.ask.badNumber);
      const heard = "heardName" in task ? task.heardName : undefined;
      if (phone) return planTask({ ...task, to: fromPhone(phone, heard) } as Task, ctx);
      return retry(t.ask.badNumber);
    }

    case "message": {
      if (!task || task.type === "call" || task.type === "emergency" || task.type === "reminder" || task.type === "save_contact") return null;
      return planTask({ ...task, message: text.trim().slice(0, 300) }, ctx);
    }

    case "time": {
      if (!task || task.type !== "reminder") return null;
      const asReminder = intent === "set_reminder" ? parsed : parseCommand(`${text} yaad dilana`, { contacts, now, uiLang: lang });
      if (asReminder.result.time) {
        return planTask({ ...task, time: asReminder.result.time, what: asReminder.result.message ?? task.what }, ctx);
      }
      return retry(t.ask.badTime);
    }

    case "youtube":
      return youtubePlan(text.trim(), t);
    case "google": {
      const q = text.trim();
      return { kind: "open", understood: t.understood.google(q), url: googleUrl(q), status: t.result.google(q) };
    }
    case "maps": {
      const q = text.trim();
      return { kind: "open", understood: t.understood.maps(q), url: mapsUrl(q), status: t.result.maps(q) };
    }
  }
}

/* ------------------------------------------------------- after confirming */

export interface Handoff {
  url: string;
  status: string;
  /** Offer to save a new number under the name the user said. */
  saveOffer?: { name: string; phone: string };
}

/** Build the hand-off for a confirmed link task. Reminders are saved by the caller. */
export function handoff(task: Task, t: Strings): Handoff | null {
  switch (task.type) {
    case "call": {
      if (!task.to) return null;
      const url = telUrl(task.to.phone);
      if (!url) return null;
      const saveOffer = !task.to.contactId && task.heardName ? { name: task.heardName, phone: task.to.phone } : undefined;
      return { url, status: t.result.dialler(task.to.name), saveOffer };
    }
    case "whatsapp": {
      if (!task.to || !task.message) return null;
      const url = whatsappUrl(task.to.phone, task.message);
      const saveOffer = !task.to.contactId && task.heardName ? { name: task.heardName, phone: task.to.phone } : undefined;
      return url ? { url, status: t.result.whatsappSend, saveOffer } : null;
    }
    case "sms": {
      if (!task.to || !task.message) return null;
      const url = smsUrl(task.to.phone, task.message);
      const saveOffer = !task.to.contactId && task.heardName ? { name: task.heardName, phone: task.to.phone } : undefined;
      return url ? { url, status: t.result.smsSend, saveOffer } : null;
    }
    case "emergency":
      return { url: "tel:112", status: t.result.emergency };
    case "reminder":
    case "save_contact":
      return null;
  }
}

/** Spoken/visible text for the confirmation screen. */
export function confirmCopy(task: Task, t: Strings, now: Date): { title: string; body: string; details: [string, string][] } {
  const c = t.confirm;
  switch (task.type) {
    case "call":
      return { title: c.call(task.to?.name ?? "?"), body: c.callBody, details: task.to ? [[c.number, formatPhone(task.to.phone)]] : [] };
    case "whatsapp":
      return {
        title: c.whatsapp(task.to?.name ?? "?"),
        body: c.whatsappBody,
        details: [[c.number, formatPhone(task.to?.phone ?? "")], [c.message, task.message ?? ""]],
      };
    case "sms":
      return {
        title: c.sms(task.to?.name ?? "?"),
        body: c.smsBody,
        details: [[c.number, formatPhone(task.to?.phone ?? "")], [c.message, task.message ?? ""]],
      };
    case "emergency":
      return { title: c.emergency, body: c.emergencyBody, details: [[c.number, "112"]] };
    case "reminder":
      return {
        title: c.reminder,
        body: c.reminderBody,
        details: [
          [c.when, task.time ? t.when(new Date(task.time), now) : "?"],
          [c.what, task.what ?? "Reminder"],
        ],
      };
    case "save_contact":
      return {
        title: c.saveContact(task.name ?? "?"),
        body: c.saveContactBody,
        details: [
          [c.name, task.name ?? ""],
          [c.number, formatPhone(task.phone ?? "")],
          ...(task.replaces ? ([[c.oldNumber, formatPhone(task.replaces)]] as [string, string][]) : []),
        ],
      };
  }
}

/**
 * YouTube: a curated, checked video when the query matches one (watch page),
 * otherwise search results. The browser cannot know whether a video plays, so
 * the status never says it is playing.
 */
export function youtubePlan(query: string | null, t: Strings): Plan {
  if (!query) return { kind: "open", understood: t.understood.youtube(null), url: youtubeUrl(null), status: t.result.opened("YouTube") };
  const video = matchYoutubeVideo(query);
  if (video) return { kind: "open", understood: t.understood.youtube(query), url: youtubeWatchUrl(video.id), status: t.result.youtubeVideo };
  return { kind: "open", understood: t.understood.youtube(query), url: youtubeUrl(query), status: t.result.youtubeSearch };
}

/** Spotify (keyless, so no playback control): a checked artist page, else search, else the home page. */
export function spotifyPlan(query: string | null, t: Strings): Plan {
  if (!query) return { kind: "open", understood: t.understood.spotify(null), url: spotifyUrl(null), status: t.result.opened("Spotify") };
  const artist = matchSpotifyArtist(query);
  if (artist) return { kind: "open", understood: t.understood.spotify(query), url: spotifyArtistUrl(artist.id), status: t.result.spotifyArtist(artist.name) };
  return { kind: "open", understood: t.understood.spotify(query), url: spotifyUrl(query), status: t.result.spotifySearch };
}
