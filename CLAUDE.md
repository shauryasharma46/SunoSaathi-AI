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
- Nothing sensitive (call, WhatsApp, reminder) executes before a full-screen Haan/Nahi confirmation
  that works by voice, touch and keyboard.
- Never say a WhatsApp message was "sent". Say "WhatsApp khul gaya hai, wahan Send dabayein".
- Say "call shuru kar raha hoon" only after the `tel:` link has been triggered.
- Say "reminder set" only after it is saved to localStorage **and read back**. Reminders fire only
  while the app is open, and the UI says so.
- Label features "Working", "Opens another app" or "Demo only". Never imply control of other apps,
  reading WhatsApp or the screen, or access to real contacts.
- If speech recognition or a voice for the language is missing, show "Limited" and fall back to
  text and buttons. Never pretend.
- No voice recordings are stored. Render user text as text (no `innerHTML`). URL-encode everything.

## Architecture
- `web/`: React + TS + Vite + Tailwind. The rule-based intent engine runs in the browser and is the
  primary path. Strings live in `web/src/i18n/{hi,en,hinglish}.ts`, typed by `Strings`.
  All localStorage access goes through `web/src/state/storage.ts`.
- `server/`: Express on :3000. Serves `web/dist`, `/healthz`, `/api/health`, and `/api/intent`
  (a stub that returns 503 `key_not_set`; the client falls back to rules).
- Intent shape: `{intent, contact, message, time, query, language, confidence}`. Allowed intents:
  call, whatsapp_message, open_whatsapp, open_youtube, google_search, set_reminder, ask_time,
  ask_date, confirm_yes, confirm_no, change_mode, unknown. Confidence < 0.6 → one clarifying question.
- Hinglish: recognition uses `hi-IN`; replies have a Roman display string and a Devanagari speech
  string spoken by a `hi-IN` voice.

## Commands
- `npm install` (root, workspaces) · `npm test` · `npm run build` · `npm start` (serves on :3000)
- Dev: `npm run dev:server` plus `npm run dev` (Vite on :5173 proxies `/api`)
- Clean-clone check: clone into a temp dir, `docker compose up --build`, then
  `curl localhost:3000` must contain "SunoSaathi" and `curl localhost:3000/healthz` must return 200.

## Out of scope (roadmap only)
Wake word, always-listening, lock-screen activation, Android/Kotlin, other languages, screen or
message reading, controlling apps, real contacts, voice matching, payments, accounts.
