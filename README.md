# SunoSaathi — "Aap bolo, phone samjhe"

A voice-first **action assistant** (not a chatbot) in **Hindi, English and Hinglish**. Say or type
one sentence and SunoSaathi does what a browser can really do: opens the dialler, WhatsApp, SMS,
YouTube, Spotify, Google, Maps or a website, sets a reminder, saves a contact, or answers the time
and date. Then it tells you honestly what happened.

It is **designed for** people with motor disabilities, blind and low-vision users, Deaf and
hard-of-hearing users, and elderly or low-digital-literacy users. It has **not** been certified
against any accessibility standard and has not yet been tested with those users at scale.

Other docs: [ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md) ·
[DEMO_SCRIPT.md](DEMO_SCRIPT.md) · [PITCH_DECK.md](PITCH_DECK.md) ·
[SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md)

## Live demo

**https://suno-saathi-ai.vercel.app/**

- **Voice needs Chrome and HTTPS.** Speech recognition works in Chrome (desktop or Android) on a
  secure page. In other browsers the app shows "Limited" and you can still type commands and tap
  buttons.
- **The live link is a static copy** of the same frontend, built with `npm run build --workspace web`
  and served from `web/dist` (config: [vercel.json](vercel.json), with [netlify.toml](netlify.toml)
  as an alternative). The app runs entirely in your browser, needs no environment variables, and
  sends the same security headers as the Docker server. The static copy has no `/healthz` or `/api`
  routes. The client doesn't call them.
- **`docker compose up --build` (below) is still the official way to run SunoSaathi.**

## Run from a clean clone (no `.env`, no API keys)

You need Git and Docker (Docker Desktop on Mac/Windows). Nothing else.

```bash
git clone https://github.com/shauryasharma46/SunoSaathi-AI.git
cd SunoSaathi-AI
docker compose up --build
```

1. Wait for `SunoSaathi listening on http://localhost:3000` (the first build takes a few minutes).
2. Open **http://localhost:3000** in **Google Chrome**. Voice recognition is most reliable there.
   `localhost` counts as a secure origin, so the microphone works without HTTPS.
3. Check: `curl -s localhost:3000 | grep SunoSaathi` prints the page title, and
   `curl -s localhost:3000/healthz` prints `{"ok":true}`.
4. Stop with `Ctrl+C`, or `docker compose down`.

No `.env` file is needed. `.env.example` only documents an optional, unused `LLM_API_KEY`.

Without Docker (Node 22+): `npm install`, `npm test`, `npm run build`, `npm start` → :3000.
Development: `npm run dev:server` plus `npm run dev` (Vite on :5173, proxies `/api`).

**Using it on a phone:** browsers allow the microphone only on `https://` or `localhost`. Opening
`http://<your-computer-ip>:3000` from a phone shows the app, but the mic is blocked; typing and
buttons still work. Voice on a phone needs the app behind HTTPS (see the launch plan in
[PITCH_DECK.md](PITCH_DECK.md)).

## What it does

Labels: **Working** = done inside the app. **Opens another app** = SunoSaathi opens the dialler,
WhatsApp, a website… and you finish there (it cannot see what happens next). **Demo only** =
placeholder, not real.

| Say or type (any of the 3 languages) | What happens | Label |
|---|---|---|
| "Mere bete Rahul ko call lagao" | Full-screen Haan/Nahi → `tel:` link → "Dialler khul gaya hai — Rahul. Wahan call button dabaiye." | Opens another app |
| "Rohit ko call karo" (not saved) | "Number bataiye" → any valid Indian mobile → confirm → dialler → offer to save | Opens another app |
| "Rahul ko message bhejo ki main ghar pahunch gaya hoon" | Confirm → `wa.me` with the text → "WhatsApp khul gaya hai, wahan Send dabayein." | Opens another app |
| "Rahul ko SMS bhejo ki …" | Confirm → `sms:` link → "Messages app khul gaya hai, wahan Send dabayein" | Opens another app |
| "Emergency" / "Police bulao" / Emergency button | Confirm → dialler with 112 (you press Call) | Opens another app |
| "YouTube kholo", "Shorts kholo" | Opens YouTube / Shorts | Opens another app |
| "YouTube par Hanuman Chalisa chalao" (12 curated devotional videos) | Opens that video's page: "video chalne wala hai. Agar na chale to play dabayein." Never claims it is playing | Opens another app |
| "YouTube par Kishore Kumar ke gaane chalao" (anything not curated) | Opens YouTube search results | Opens another app |
| "Spotify par Arijit Singh ke gaane chalao" (10 curated artists) | Opens the artist's page (press Play there); anything else opens Spotify search | Opens another app |
| "Insta kholo", "Reels kholo", "Gmail kholo", "WhatsApp web kholo" | Opens the site; unknown sites fall back to a Google search | Opens another app |
| "WhatsApp status kholo" | Opens WhatsApp: "Neeche Status tab dabayiye" (there is no direct Status link) | Opens another app |
| "Google par weather search karo" | Opens Google search | Opens another app |
| "Aaj ka mausam kaisa hai?" (general questions) | Does **not** invent an answer; opens a Google search | Opens another app |
| "Gwalior station ka raasta" | Opens Google Maps directions | Opens another app |
| "Kal subah 7 baje dawa ki yaad dilana" | Confirm → saved in this browser → read back → "Reminder set" | Working (rings only while the app is open) |
| "Mere reminders dikhao" | Lists reminders, with remove buttons | Working |
| "Rahul ka number 9876543210 save karo" | Confirm (name + number) → saved in this browser → read back → "Rahul save ho gaya" | Working |
| Settings → Contacts → Import (.vcf / Google .csv) | Read on the device, never uploaded → "X contacts import hue, Y chhod diye" | Working |
| "Mummy ko call karo", "bete ko message bhejo" | Uses the relation label you set on a contact | Opens another app |
| "Abhi kitna time hua hai?", "Aaj kaunsa din hai?" | Answered on the device | Working |
| "Tum kya kar sakte ho?" | Lists abilities with three tappable examples | Working |
| "Brightness kam karo" / "badhao" | Dims the **app** only: "App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye." | Working (app only) |
| "Mujhe bolkar nahi, screen par jawab do" | Captions-only: no speech, everything on screen | Working |
| Rahul, Sunita, Doctor Sharma (pre-filled contacts) | Fictional numbers (+91 98000 0000x), labelled "Demo" in the list; delete or overwrite them | Demo only |
| `/api/intent` (optional AI route) | Server stub that always returns 503 `key_not_set`; the app never calls it and needs no key | Demo only (not active) |

The main screen is kept simple: a big mic orb with the wake-word hint, the
"You said / I understood / action card" area, a text box, and one bottom bar with eight daily tasks:
**Call, WhatsApp, YouTube, Shorts, Reels, Google, Reminder, Emergency**. Each works by touch,
keyboard and voice. History and Settings sit behind two small buttons.

### Accessibility modes (combine freely, change any time in Settings)

A first-run setup asks for the language (big buttons) and how you want to use SunoSaathi. It works
by touch and keyboard (1–4 toggle modes, Enter starts) and can be read aloud. Text size
(100–200%) and a high-contrast black-and-yellow theme are also there.

| Mode | What it does | Honest limits |
|---|---|---|
| **Hands-free** | Wake word + auto-listening sessions, Haan/Nahi by voice, every control ≥ 72px, keys: Space = mic, Y/N, Esc = stop, 1–8 = bottom tasks | Only while the tab is open in Chrome; Chrome needs one tap before the mic opens |
| **Screen-reader friendly** | Landmarks, one live region for every state, focus moves to results and to Haan, descriptive labels, keyboard-only use end to end | Designed for VoiceOver/NVDA; not yet tested with real screen-reader users |
| **Captions-only** | No speech; live transcript of what you say; status chip with icon, colour and text; full-screen flashing reminder alert | Recognition still needs Chrome; typing always works |
| **Simple (elders)** | Big buttons, one big mic, six tasks only, short polite "aap" replies, slower speech | — |

### The "Limited" fallback

If the browser has no speech recognition (Firefox, most Safari versions) or no voice for the
language, the status badge says **Limited** and explains why. The mic button is disabled with the
reason next to it, and everything still works by typing and buttons. If there is no Hindi voice,
the app says so and shows where to install one (Mac: System Settings → Accessibility → Spoken
Content → System Voice → Manage Voices → Hindi). It never pretends to listen or speak.

## Hands-free voice

1. Press **"Sunna shuru karo"** once (Chrome needs one click before it allows the microphone).
2. Say **"SunoSaathi"** ("suno saathi", "सुनो साथी", "hey suno saathi" also work), alone or with the
   command: "SunoSaathi, Rahul ko call karo".
3. A session starts. The mic reopens after each spoken reply, so the number and Haan/Nahi can be
   answered by voice.
4. The session ends when the task is done, on "bas / band karo / ruko / stop", or after 20 seconds
   of silence. Then it waits for the wake word again.

- **Only while the tab is open in Chrome.** No background listening, no lock screen. A red
  "Mic chalu" bar is visible whenever the mic is open; the stop button or **Esc** closes it.
- Recognition is fully stopped before SunoSaathi speaks, so it never hears itself. It reopens 500 ms
  after speech ends. Replies are spoken in short chunks with a safety timeout, and the words being
  spoken are shown on screen.
- **Earphone mode** (Settings, off by default): shorter spoken replies and a 1.2 s gap before the
  mic reopens.
- **Bluetooth earphones:** Chrome's recognition always uses the system's default microphone; a page
  cannot choose it. If that is the earbuds, opening the mic switches them to the low-quality headset
  profile and closing it switches back, which garbles speech. **SunoSaathi cannot fix Bluetooth
  audio quality.** What helps: set Input to the built-in microphone and Output to the earphones
  (Mac: System Settings → Sound → Input). Settings has an "Earphone tip" card, and if the default
  mic's name looks like Bluetooth earphones, a one-time dismissible banner shows the tip. It never
  changes a setting by itself.
- **Screen-only replies:** turn off "Bolkar jawab" in Settings or use Captions-only. Nothing is
  spoken, the mic is never closed for speech, and Haan/Nahi still work by voice, touch and keys.
- Chrome ends recognition on its own (silence, time limits, network); SunoSaathi restarts it with a
  short back-off. If mic permission is denied it stops and says so.

## Importing contacts

A web page cannot read the phone's address book. You give SunoSaathi a copy, once:
**Settings → Contacts → Import contacts**. The file is read in the browser and never uploaded. It is
a one-time copy, **not a sync**: changes on the phone appear only after you import again.

- **Formats:** vCard `.vcf` (2.1, 3.0, 4.0, including folded lines and Hindi names) and Google
  Contacts `.csv`. Several numbers per contact are kept; an Indian mobile is used for calls.
- **Numbers** are normalised to international format with +91 as the default (`+91 98765 43210`,
  `098765 43210`, `98765-43210` → `+919876543210`). Contacts with no valid number, toll-free or short
  codes, and numbers already saved are skipped; duplicates are merged by number.
  The result reads "X contacts import hue, Y chhod diye".
- **Limit:** 2000 contacts in total, files up to 5 MB. The list shows 50 at a time with search.
- **Relations:** each contact has a "Rishta" picker (son, daughter, father, mother, wife, husband,
  brother, sister, grandchild, doctor, friend), so "papa ko call karo" works. "Papa ka number …
  save karo" sets it automatically.
- **Android Chrome:** a **Phone se chunein** button opens the system contact picker
  (`navigator.contacts.select`, HTTPS or localhost only); you choose which contacts to share. Other
  browsers show a one-line explanation instead.

How to export a file:

- **Google Contacts** (where most Android phones keep contacts): contacts.google.com on a computer
  → Export → **Google CSV** or **vCard** → Export.
- **iPhone:** Contacts → Lists → long-press **All Contacts** → Export → save the `.vcf` to Files.
  Mac: Contacts app → select all → File → Export → Export vCard. iCloud: icloud.com/contacts →
  select all → ⋯ → Export vCard.
- **Android Contacts app:** Fix & manage (or ⋮ → Settings) → **Export to file** → save the `.vcf`.

A sample file to try: `web/src/state/__fixtures__/sample.vcf` (fictional numbers).

## Curated YouTube videos and Spotify artists

With no API key, SunoSaathi cannot search YouTube or start Spotify playback. For common requests it
keeps a small checked list: `web/src/data/youtubeVideos.ts` (12 devotional videos from official
label channels) and `web/src/data/spotifyArtists.ts` (10 artists). Every ID was checked with the
oEmbed endpoint when it was added (there are no checks at runtime). Autoplay may be blocked, so the
app always says to press Play if the video does not start.

## Pop-ups and links

Browsers open new tabs, the dialler or the SMS app only right after a real tap. After a voice
command there is no tap, so SunoSaathi checks first (`navigator.userActivation`). If the browser
would block it, the card says so, speaks "Yahan dabakar kholiye", and shows one big link. The first
time, a help card explains Chrome's pop-up icon → **Always allow** for this site.

## Honesty and safety rules

- Calls, WhatsApp, SMS, 112, reminders and contact saves **always** need a full-screen Haan/Nahi
  confirmation (touch, keyboard Y/N/Esc, or voice). Nothing runs before it.
- Statuses say what actually happened ("Dialler khul gaya hai"), never that a call was placed or a
  message was sent. A browser cannot know.
- "Reminder set" and "save ho gaya" are said only after the data is written and read back.
- No voice recordings are stored. Contacts, reminders and settings live only in this browser's
  localStorage. Clearing site data removes them.
- A browser cannot read your phone's contacts, messages or screen, or control other apps, and
  SunoSaathi never claims to.
- User text is rendered as text (no `innerHTML`), and everything put in a URL is encoded.

## Language policy

Exactly three languages: **Hindi (`hi`), English (`en`), Hinglish (`hinglish`)**. No others are
supported or claimed.

- **Recognition:** Hindi and Hinglish use `hi-IN` (handles code-mixed speech); English uses `en-IN`.
- **Understanding:** Devanagari is transliterated to Roman and reduced to a phonetic key, so
  "व्हाट्सऐप" = "WhatsApp" and "राहुल" = "Rahul" = "Rahool".
- **Replies:** Hinglish replies are shown in Roman but spoken from the Hindi (Devanagari) text when a
  Hindi voice exists, because Hindi voices read Roman badly.
- **Which voice:** one pure function (`web/src/speech/voices.ts`, `pickVoice`) decides: your choice in
  Settings for that language; else a female on-device voice (en-IN: Veena, Heera, Neerja, Kalpana;
  hi-IN: Lekha, Kalpana, Swara); else any on-device voice; else an online "Google …" voice; else
  text only. A male voice is used only when no female voice exists, and then a one-time hint says
  so. Gender is guessed from voice names (browsers do not report it). Online voices can stall: they
  get one sentence at a time, and a stall is retried once with the next on-device voice, then the
  reply stays on screen only.
- **Settings → Awaaz settings:** voice for the current language (on device / online), "Prefer local
  voices" (on by default), speed, "Test voice", and Advanced → "Show available voices" (name,
  language, on device) for troubleshooting.

## Limits

- **Browser:** voice input needs Chrome (or Edge) and usually an internet connection (Chrome sends
  the audio to Google's speech service). Safari and Firefox get the Limited fallback.
- **Only while open:** no background or lock-screen listening; reminders ring only while the tab is
  open.
- **No direct actions:** calls, WhatsApp and SMS open the other app with everything filled in; the
  user presses Call or Send there.
- **Contacts:** typed, saved by voice, or imported from a file. There is no sync with the phone, and
  the limit is 2000.
- **Understanding:** the engine is rule-based. Unusual phrasings get one clarifying question or
  "samajh nahi aaya". Contact names are matched strictly: one-letter slips ask "Did you mean …?".
- **Bluetooth earphones:** audio can glitch (see above); the app cannot choose the microphone.
- **Fonts** load from Google Fonts; offline, the system font is used.
- **Testing:** 734 automated tests (`npm test`) and manual testing in Chrome on a Mac. Not yet tested
  with screen-reader users, on many Android phones, or with elderly users in the field.

Native features (device brightness, flashlight, volume, contact access, direct calls, lock-screen
wake word) need an Android app: see [ROADMAP.md](ROADMAP.md).
