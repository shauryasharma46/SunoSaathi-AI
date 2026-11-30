import type { RelationId } from "../engine/relations";

/**
 * Exactly three languages are in scope. Adding a language means adding a
 * code here, a strings file, and locale entries; nothing else changes.
 */
export const LANGUAGES = ["hi", "en", "hinglish"] as const;
export type Lang = (typeof LANGUAGES)[number];

/** Speech recognition locale. Hinglish has no locale; hi-IN handles code-mixed speech best. */
export const SPEECH_LOCALE: Record<Lang, "hi-IN" | "en-IN"> = {
  hi: "hi-IN",
  en: "en-IN",
  hinglish: "hi-IN",
};

/**
 * Voice for spoken replies. Hinglish replies are Roman text; Hindi voices
 * read Roman badly, Indian-English voices read it understandably.
 * Falls back to hi-IN if no en-IN voice exists.
 */
export const VOICE_LOCALE: Record<Lang, "hi-IN" | "en-IN"> = {
  hi: "hi-IN",
  en: "en-IN",
  hinglish: "en-IN",
};

/** <html lang> value per UI language. Hinglish is Hindi written in Roman script. */
export const HTML_LANG: Record<Lang, string> = {
  hi: "hi",
  en: "en-IN",
  hinglish: "hi-Latn",
};

export type ModeName = "captions" | "voice";

export interface Strings {
  languageName: string;
  tagline: string;
  chooseLanguage: string;
  skipToMain: string;
  footerHonesty: string;

  status: {
    ready: string;
    limited: string;
    noRecognition: string;
    noVoice: string;
    fullVoice: string;
    error: string;
  };

  mic: {
    heard: string;
    denied: string;
    noMic: string;
    network: string;
    failed: string;
    unavailable: string;
    answerByVoice: string;
  };

  /** Hands-free voice: wake word, sessions and voice settings. */
  voice: {
    start: string;
    stop: string;
    talkNow: string;
    state: { off: string; wake: string; listening: string; speaking: string; waiting: string };
    wakeHint: string;
    tabOnly: string;
    greet: string;
    again: string;
    stopped: string;
    silence: string;
    indicator: string;
    escHint: string;
    settings: string;
    voiceLabel: string;
    auto: string;
    speed: string;
    preview: string;
    sample: string;
    noHindi: string;
    close: string;
    /** Label after a voice name: on-device or online (remote) voice. */
    local: string;
    remote: string;
    preferLocal: string;
    preferLocalDesc: string;
    advanced: string;
    showVoices: string;
    hideVoices: string;
    colName: string;
    colLang: string;
    colLocal: string;
    yes: string;
    no: string;
    noVoices: string;
    /** One-time hint when every voice for the language sounds male (gender guessed from names). */
    onlyMale: string;
    ok: string;
    /** Speech stalled and no other voice worked: text only. */
    stalled: string;
  };

  input: { label: string; placeholder: string; send: string };

  settings: {
    speech: string;
    on: string;
    off: string;
    captionsOnly: string;
    screen: (percent: number) => string;
    resetScreen: string;
    contacts: string;
    reminders: string;
    /** Earphone mode switch: name and an honest one-line description. */
    earphone: string;
    earphoneDesc: string;
    /** Under the spoken-replies switch: off means replies only on screen. */
    speechDesc: string;
    earphoneTipTitle: string;
    earphoneTip: string;
    earphoneTipMac: string;
    /** Banner title when the default mic looks like Bluetooth earphones (device label as text). */
    btDetected: (device: string) => string;
    btSpeechOff: string;
    btOk: string;
    /** Label for the on-screen caption of what is being spoken. */
    spokenNow: string;
  };

  panel: {
    youSaid: string;
    youPressed: string;
    understood: string;
    idleHint: string;
    waitingConfirm: string;
    openLink: string;
  };

  /** The one bottom bar of daily tasks. */
  bar: {
    label: string;
    call: string;
    whatsapp: string;
    youtube: string;
    shorts: string;
    reels: string;
    google: string;
    reminder: string;
    emergency: string;
  };

  menu: {
    history: (n: number) => string;
    noHistory: string;
    settings: string;
    close: string;
    home: string;
  };

  /** One-time help when the browser blocks a new tab. */
  popup: {
    title: string;
    body: (host: string) => string;
    ok: string;
  };

  labels: { opensApp: string; demo: string };

  /** "I understood" — plain words. */
  understood: {
    call: (name: string) => string;
    whatsapp: (name: string) => string;
    sms: (name: string) => string;
    emergency: string;
    reminder: string;
    youtube: (query: string | null) => string;
    spotify: (query: string | null) => string;
    google: (query: string) => string;
    question: string;
    maps: (place: string | null) => string;
    site: (name: string) => string;
    whatsappOpen: string;
    whatsappStatus: string;
    saveContact: (name: string) => string;
    time: string;
    date: string;
    reminders: string;
    help: string;
    captions: string;
    voice: string;
    dim: string;
    bright: string;
    answer: string;
    unknown: string;
  };

  ask: {
    whoCall: string;
    whoMessage: string;
    notSaved: (name: string) => string;
    numberFor: (name: string) => string;
    badNumber: string;
    saveName: string;
    didYouMean: (name: string) => string;
    message: (name: string) => string;
    time: string;
    badTime: string;
    youtube: string;
    youtubeHome: string;
    google: string;
    googleHome: string;
    maps: string;
  };

  confirm: {
    call: (name: string) => string;
    whatsapp: (name: string) => string;
    sms: (name: string) => string;
    emergency: string;
    reminder: string;
    callBody: string;
    whatsappBody: string;
    smsBody: string;
    emergencyBody: string;
    reminderBody: string;
    saveContact: (name: string) => string;
    saveContactBody: string;
    name: string;
    oldNumber: string;
    number: string;
    message: string;
    when: string;
    what: string;
    yes: string;
    no: string;
    keysHint: string;
    /** Spoken after the title. */
    prompt: string;
  };

  result: {
    dialler: (name: string) => string;
    whatsappSend: string;
    smsSend: string;
    emergency: string;
    reminderSet: (when: string, what: string) => string;
    reminderOpenOnly: string;
    reminderFailed: string;
    cancelled: string;
    nothingToConfirm: string;
    gaveUp: string;
    blocked: string;
    opened: (name: string) => string;
    /** A curated video's watch page opened. Never claims it is playing. */
    youtubeVideo: string;
    /** YouTube search results opened. */
    youtubeSearch: string;
    spotifyArtist: (artist: string) => string;
    spotifySearch: string;
    reels: string;
    shorts: string;
    whatsappStatus: string;
    siteFallback: (name: string) => string;
    google: (query: string) => string;
    question: string;
    maps: (place: string) => string;
    timeNow: (d: Date) => string;
    dateToday: (d: Date) => string;
    help: string;
    unknown: string;
    examples: [string, string, string];
    captionsOn: string;
    voiceOn: string;
    dim: string;
    bright: string;
    saveOffer: (name: string) => string;
    saveYes: string;
    saveNo: string;
    saved: (name: string) => string;
    contactExists: (name: string) => string;
    contactSaveFailed: string;
    remindersNone: string;
    remindersCount: (n: number) => string;
  };

  reminders: {
    title: string;
    none: string;
    openOnly: string;
    remove: string;
    alertTitle: string;
    dismiss: string;
  };

  contacts: {
    title: string;
    close: string;
    privacy: string;
    add: string;
    name: string;
    phone: string;
    nickname: string;
    nicknameHint: string;
    save: string;
    remove: string;
    invalidPhone: string;
    nameRequired: string;
    added: (name: string) => string;
    importTitle: string;
    importButton: string;
    importHint: string;
    /** Never "synced": a browser copies a file once, it cannot sync an address book. */
    imported: (imported: number, skipped: number) => string;
    importNothing: string;
    importFailed: string;
    importTooBig: string;
    limit: (max: number) => string;
    pickPhone: string;
    pickUnsupported: string;
    pickFailed: string;
    saveFailed: string;
    relation: string;
    relationNone: string;
    relations: Record<RelationId, string>;
    search: string;
    count: (n: number) => string;
    showMore: (n: number) => string;
    noMatch: string;
    otherNumbers: string;
  };

  /** First-run setup and the four combinable accessibility modes. */
  modes: {
    title: string;
    intro: string;
    step1: string;
    step2: string;
    readAloud: string;
    start: string;
    rerun: string;
    handsFree: { name: string; desc: string };
    screenReader: { name: string; desc: string };
    captions: { name: string; desc: string };
    simple: { name: string; desc: string };
    textSize: string;
    smaller: string;
    larger: string;
    contrast: string;
    keysHint: string;
    captionsBanner: string;
    helpShort: string;
    announceConfirm: (title: string) => string;
    needsTap: string;
  };

  /** Descriptive labels for the bottom-bar buttons (read by screen readers). */
  barHints: {
    call: string;
    whatsapp: string;
    youtube: string;
    shorts: string;
    reels: string;
    google: string;
    reminder: string;
    emergency: string;
  };

  when: (d: Date, now: Date) => string;
}
