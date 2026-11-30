# CLAUDE.md — SunoSaathi permanent rules

SunoSaathi ("Aap bolo, phone samjhe") is an accessibility-first voice and text assistant.
It is **designed for** people with motor disabilities, blind and low-vision users, Deaf and
hard-of-hearing users, and elderly or low-digital-literacy users. It has not been certified for
any of them.

## Hard rules (breaking one fails the submission)
- `docker compose up --build` must work from a clean clone with **no `.env` and no API keys**.
  Port 3000 must show the real SunoSaathi screen, never a default page.
- Never commit secrets. No keys in frontend code. `.env.example` holds placeholders only.
- Exactly three languages: Hindi (`hi`), English (`en`), Hinglish (`hinglish`). Never claim others.
- Never claim WCAG compliance or screen-reader certification.
- Work only inside this repository. `/Users/mac` is itself a Git repo, so always run
  `git -C /Users/mac/SunoSaathi/SunoSaathi-AI …`. Never touch the parent.
- Small commits with clear messages. Never force-push. Ask before pushing, installing, deploying
  or using credentials.

## Honesty rules (product)
- SunoSaathi is a voice-first action assistant, not a chatbot: command → "I understood" → action card.
- Nothing sensitive (call, WhatsApp, SMS, 112, reminder) executes before a full-screen Haan/Nahi
  confirmation that works by voice, touch and keyboard.
- Status says what actually happened: "Dialler khul gaya hai", "WhatsApp khul gaya hai, wahan Send
  dabayein". Never claim a call was placed or a message was sent.
- If `window.open` is blocked, say so and show a button. Never claim the page opened.
- General questions (weather, news, facts) are never answered from invention: open a Google search.
- YouTube/Spotify: only curated IDs checked via oEmbed (`web/src/data/`); otherwise search. Never say a
  video or song is playing: "video chalne wala hai. Agar na chale to play dabayein."
- Brightness is in-app dimming only: "App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye."
- WhatsApp has no status link: "WhatsApp khul gaya hai. Neeche Status tab dabayiye."
- Say "reminder set" only after it is saved to localStorage **and read back**. Reminders fire only
  while the app is open, and the UI says so.
- Label features "Working", "Opens another app" or "Demo only". Never imply control of other apps,
  reading WhatsApp or the screen, or access to real contacts. Contacts come only from the user:
  typed, saved by voice (after Haan/Nahi), or a one-time `.vcf`/`.csv` import / Android contact
  picker (`state/importContacts.ts`, max 2000). Say "X contacts import hue", never "synced".
- If speech recognition or a voice for the language is missing, show "Limited" and fall back to
  text and buttons. Never pretend.
- No voice recordings are stored. Render user text as text (no `innerHTML`). URL-encode everything.

## Architecture
- `web/`: React + TS + Vite + Tailwind. The rule-based intent engine runs in the browser and is the
  primary path. Strings live in `web/src/i18n/{hi,en,hinglish}.ts`, typed by `Strings`.
  All localStorage access goes through `web/src/state/storage.ts`.
- `server/`: Express on :3000. Serves `web/dist`, `/healthz`, `/api/health`, and `/api/intent`
  (a stub that returns 503 `key_not_set`; the client falls back to rules).
- Intent shape: `{intent, contact, message, time, query, language, confidence}`. Allowed intents
  (`web/src/engine/types.ts`): call, whatsapp_message, send_sms, emergency_call, open_whatsapp,
  open_youtube, open_spotify, open_site, save_contact, google_search, maps_directions, set_reminder, list_reminders, ask_time,
  ask_date, help, set_brightness, confirm_yes, confirm_no, change_mode, unknown.
  Confidence < 0.6 → one clarifying question.
- `web/src/engine/` parses; `web/src/assistant/planner.ts` turns a parse into ask / confirm / open /
  say (pure, unit-tested); `App.tsx` executes. All URLs are built in `web/src/actions/links.ts`.
- Contact fuzzy matching is strict (one edit, same first letter, ≥4 letters) and always asks
  "Did you mean …?". Emergency and other safety words are never fuzzy-matched.
- Hinglish: recognition uses `hi-IN`. Replies are displayed in Roman but spoken from the Hindi
  (Devanagari) string table when a Hindi voice exists (`App.tsx` plans every reply twice via `dual`).
  Voice choice is one pure function, `speech/voices.ts` (`pickVoice`): user's per-language choice →
  female local (name lists) → other local → remote → none. Never male if a female voice exists;
  gender is inferred from names. Remote voices stall-retry once with a local voice, then text only.
- Hands-free voice: `speech/voiceLoop.ts` (pure, fake-timer tested) handles wake word
  (`speech/wake.ts`), sessions, auto-restart with back-off, 20 s silence, and pausing during TTS.
  Never claim background or always-on listening: it works only while the tab is open in Chrome.
- Native-Android-only features (device brightness, flashlight, volume, contacts, direct calls) are
  roadmap only (`ROADMAP.md`).

## Commands
- `npm install` (root, workspaces) · `npm test` · `npm run build` · `npm start` (serves on :3000)
- Dev: `npm run dev:server` plus `npm run dev` (Vite on :5173 proxies `/api`)
- Clean-clone check: clone into a temp dir, `docker compose up --build`, then
  `curl localhost:3000` must contain "SunoSaathi" and `curl localhost:3000/healthz` must return 200.

## Out of scope (roadmap only)
Wake word, always-listening, lock-screen activation, Android/Kotlin, other languages, screen or
message reading, controlling apps, real contacts, voice matching, payments, accounts.
