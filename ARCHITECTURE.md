# SunoSaathi architecture

A single-page React app does almost everything in the browser. A small Express server only serves
the built files and health checks. No API keys, no database, no accounts.

```
 Browser (Chrome)                                                      Server (Express :3000)
┌──────────────────────────────────────────────────────────────┐     ┌──────────────────────────┐
│  Mic (Web Speech API)   Text box   Buttons / keys            │     │ GET /          web/dist  │
│        │                   │          │                      │     │ GET /healthz   {ok:true} │
│        ▼                   │          │                      │     │ GET /api/health          │
│  speech/voiceLoop  (wake word, sessions, restarts, 20 s      │     │ POST /api/intent → 503   │
│        │            silence, pause while speaking)           │     │   key_not_set (stub,     │
│        ▼                   ▼          ▼                      │     │   never called by app)   │
│  engine/  parseCommand(text) → {intent, contact, message,    │     └──────────────────────────┘
│           time, query, language, confidence}  (rules, zod)   │
│        ▼                                                     │
│  assistant/planner  → ask | confirm | open | say | mode …    │   (pure functions, unit-tested)
│        ▼                                                     │
│  App.tsx  executes: ConfirmDialog (Haan/Nahi) → actions/links│──► tel: / sms: / wa.me / YouTube /
│        │            (all URLs built + encoded here)          │    Spotify / Google / Maps (new tab)
│        ├─► state/storage (localStorage: contacts, reminders, │
│        │   profile, settings)                                │
│        └─► speech/speechQueue + useSpeaker (TTS, chunked)    │
└──────────────────────────────────────────────────────────────┘
```

## Folders

| Path | What it holds |
|---|---|
| `web/src/engine/` | Rule-based intent engine. `normalize.ts` and `transliterate.ts` turn Devanagari and Roman spellings into one phonetic key; `lexicon.ts` maps words to concepts (CALL, WHATSAPP, SAVE…); `rules.ts` picks the intent; `contacts.ts` does strict contact matching (exact name, nickname, relation label, or a one-edit near miss that is always confirmed); `phone.ts` reads numbers including spoken digits and normalises to E.164; `time.ts` parses reminder times; `schema.ts` validates every result with zod. |
| `web/src/assistant/planner.ts` | Turns a parse into a plan: ask one question, confirm a sensitive task, open a link, or say something. Pure and unit-tested. Also builds the confirmation copy and the hand-off status ("Dialler khul gaya hai"). |
| `web/src/actions/` | `links.ts` builds every outgoing URL (sanitised and URL-encoded). `opener.ts` opens a new tab only when the browser will allow it, otherwise the UI shows a tap-to-open link. |
| `web/src/speech/` | `voiceLoop.ts` (pure, fake-timer tested state machine for wake word, sessions, back-off, silence and pausing during speech), `wake.ts`, `speechQueue.ts` (chunked TTS with per-chunk timeouts), `capabilities.ts` (what the browser supports, voice ranking, the Limited status), `bluetooth.ts` (Bluetooth-looking mic hint). |
| `web/src/state/` | `storage.ts` is the only code that touches localStorage. `contacts.ts`, `reminders.ts`, `profile.ts` keep data; `importContacts.ts` parses vCard/CSV and merges imports (2000 cap). |
| `web/src/data/` | Curated YouTube video IDs and Spotify artist IDs, plus the spelling-tolerant matcher. |
| `web/src/i18n/` | `hi.ts`, `en.ts`, `hinglish.ts`, all typed by `Strings` in `types.ts`, so a missing string fails the build. `honesty.test.ts` scans every string for forbidden claims ("sent", "call ho gaya", "WCAG"…). |
| `web/src/components/` | UI: mic area, command panel, confirmation dialog, bottom bar, settings, contacts, first-run setup, earphone tip. |
| `server/src/` | Express app: static files, SPA fallback, health routes, the `/api/intent` stub, security headers (`nosniff`, `DENY` framing, mic allowed for this origin only). |

## One command, end to end

"SunoSaathi, Rahul ko call karo", spoken:

1. `voiceLoop` hears the wake word in the transcript and starts a session; the rest of the sentence
   is the command.
2. `parseCommand` returns `{intent: "call", contact: "Rahul", confidence: 0.95}`. Below 0.6 the
   planner asks exactly one clarifying question instead.
3. `plan()` returns `confirm` with the task. `App.tsx` shows the full-screen Haan/Nahi dialog and
   speaks "Rahul ko call karein? Haan ya Nahi?" (in Devanagari when a Hindi voice exists).
4. Before speaking, `useSpeaker` asks `voiceLoop.pauseForSpeech`, which fully stops recognition. The
   reply is spoken in chunks; 500 ms after the last one the mic reopens.
5. "Haan" is parsed as `confirm_yes`. `handoff()` builds `tel:+919800000001`, `opener` opens it,
   and the card says "Dialler khul gaya hai — Rahul. Wahan call button dabaiye."

## Design decisions

- **Rules first, not an LLM.** It runs offline after load, costs nothing, answers in milliseconds,
  and cannot invent facts. The `IntentResult` shape and zod schema are what an LLM route would also
  have to satisfy, so one can be added later without touching the planner.
- **Pure core, thin shell.** Engine, planner, voice loop and speech queue have no React and no DOM,
  so they are tested directly (fake timers for the voice loop).
- **Hinglish spoken from Hindi.** Every reply is planned twice (`dual` in `App.tsx`): the Roman
  plan is shown, the Devanagari plan is spoken.
- **Honesty is enforced by tests**, not only by review: the string scan, "never claims playing" and
  "nothing opens before Haan" tests.

## Data and privacy

- localStorage keys (prefix `sunosaathi:`): `contacts`, `reminders`, `profile`, `lang`, `speech`,
  `voiceURI`, `voiceRate`, `brightness`, `popupHelpSeen`, `btTipSeen`.
- No audio is recorded or stored by the app. Chrome's speech recognition sends audio to Google's
  service; that is Chrome's behaviour, outside the app's control.
- The app makes no network requests of its own. The page loads Google Fonts, and outgoing links
  open other sites only after the user confirms or taps.

## Testing

`npm test` runs Vitest with jsdom: 727 web tests and 7 server tests. They cover the engine
(including Hindi and Hinglish command sets), the planner, the voice loop, the speech queue, contact
import with vCard and CSV fixtures, the media matcher, accessibility checks (focus restore, labels,
contrast tokens) and full App flows with mocked recognition and speech. Clean-clone check:
`docker compose up --build`, then curl `/` and `/healthz` (see SUBMISSION_CHECKLIST.md).
