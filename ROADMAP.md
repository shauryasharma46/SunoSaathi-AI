# SunoSaathi Roadmap

The web app does only what a browser can honestly do. Everything below is future work.

## Needs a native Android app

A browser cannot do these. They need an Android app with the right system permissions:

- **Device brightness** (today: in-app dimming only, and the app says so).
- **Flashlight** and **volume** control.
- **Reading and syncing the phone's contacts automatically** (today: a one-time import from a
  `.vcf`/`.csv` file, or Android Chrome's contact picker, saved in this browser only; at most 2000
  contacts and 5 MB per file; changes on the phone need a new import).
- **Placing calls directly** without the dialler (today: the dialler opens with the number filled in;
  the user presses Call).
- **Wake word and lock-screen activation** ("Hey Saathi" while the phone is locked) through Android's
  `VoiceInteractionService`. No app can work while the phone is switched off.
- Reminders that ring when the app is closed (system alarms and notifications).

## More languages

Today exactly three are supported: Hindi, English and Hinglish. The code is structured so a language
is one strings file plus locale entries. Candidates, after native-speaker review: Bengali, Marathi,
Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia.

## Security

- 4-digit PIN (salted hash, local) before call / WhatsApp / SMS / reminder confirmation, with a
  30-second lockout after three wrong tries.
- **WebAuthn** (fingerprint / face unlock) as an alternative to the PIN.

## Optional AI upgrade

An LLM intent route (`/api/intent`) behind a server-side key, with strict schema validation and
automatic fallback to the rule engine. Today it is a stub that returns `key_not_set`; the app works
fully without it.
