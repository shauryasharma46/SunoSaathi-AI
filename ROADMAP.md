# SunoSaathi Roadmap

The web app does only what a browser can honestly do. Everything below is future work, roughly in
order. Nothing here is built yet.

## 1. Native Android app: lock-screen assistant

The biggest gap for the people SunoSaathi is designed for is that it works only while a Chrome tab
is open. An Android app (Kotlin) would register as the phone's assistant through Android's
`VoiceInteractionService` / assist APIs, so it can be started from the lock screen or by
long-pressing the home button, and reuse the same intent engine and string tables.

With the right system permissions it could also do what a browser cannot:

- **Native contact access:** read the phone's contacts (`READ_CONTACTS`), with permission, so there
  is no file import and no 2000-contact cap. Today: one-time `.vcf`/`.csv` import or Android Chrome's
  contact picker, stored in the browser only (max 2000 contacts, 5 MB per file); changes on the phone
  need a new import.
- **Direct calls** (`CALL_PHONE`), still after a Haan/Nahi confirmation. Today the dialler opens
  with the number filled in and the user presses Call.
- **Device brightness, flashlight and volume.** Today brightness is in-app dimming only, and the
  app says so.
- **Reminders that ring when the app is closed** (system alarms and notifications). Today they ring
  only while the tab is open.
- **Choosing the microphone**, so Bluetooth earphones can stay in good-quality playback mode. Today
  the user has to change the Mac/phone sound settings.

No app can work while the phone is switched off.

## 2. System-wide wake word

Today "SunoSaathi" works as a wake word only inside the open tab, with the mic visibly on. A real
always-available wake word ("Suno Saathi" with the screen off) needs an on-device keyword-spotting
model running in the Android app, with a clear on/off switch, a visible indicator and battery
testing. It will never send audio anywhere until the wake word is heard.

## 3. More languages

Today exactly three are supported: Hindi, English and Hinglish. The code is built so a language is
one strings file plus locale entries, but each needs its own command lexicon, voice checks and
native-speaker review before it is claimed. Candidates: Bengali, Marathi, Tamil, Telugu, Gujarati,
Kannada, Malayalam, Punjabi, Odia.

## 4. Security: WebAuthn and PIN

- **WebAuthn** (fingerprint / face unlock through the browser) as an optional step before call,
  WhatsApp, SMS or contact-save confirmations, for users who share a phone.
- A 4-digit PIN (salted hash, local only) as a fallback, with a 30-second lockout after three wrong
  tries.
- Both must stay optional: an extra step is a barrier for some motor-impaired users.

## 5. Testing with the people it is designed for

Before any accessibility claim: sessions with blind and low-vision users (TalkBack, VoiceOver,
NVDA), Deaf and hard-of-hearing users (captions-only), motor-impaired users (hands-free only) and
elderly first-time smartphone users, on low-end Android phones. Fix what they find; then consider a
formal accessibility audit.

## 6. Optional AI upgrade

An LLM intent route (`/api/intent`) behind a server-side key, with the same strict schema validation
and automatic fallback to the rule engine for messy phrasings. Today it is a stub that returns
`key_not_set`, the client does not call it, and the app works fully without it. It must never
answer factual questions itself; those still open a search.
