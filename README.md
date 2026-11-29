# SunoSaathi — "Aap bolo, phone samjhe"

A voice-first **action assistant** (not a chatbot) in **Hindi, English and Hinglish**. Say or type
one sentence and SunoSaathi does what a browser can really do: opens the dialler, WhatsApp, SMS,
YouTube, Google, Maps or a website, sets a reminder, or answers the time and date — and tells you
honestly what happened.

Designed for people with motor disabilities, blind and low-vision users, Deaf and hard-of-hearing
users, and elderly or low-digital-literacy users. It has not been certified against any standard.

## Run (no `.env`, no API keys)

```bash
git clone https://github.com/shauryasharma46/SunoSaathi-AI.git
cd SunoSaathi-AI
docker compose up --build
```

Open http://localhost:3000 in **Chrome** (voice recognition is most reliable there).

Develop: `npm install`, `npm test`, `npm run build && npm start`.

## What it does

| Say or type (any of the 3 languages) | What happens | Label |
|---|---|---|
| "Mere bete Rahul ko call lagao" | Full-screen Haan/Nahi → `tel:` link → "Dialler khul gaya hai" | Opens another app |
| "Rohit ko call karo" (not saved) | "Number bataiye" → any valid Indian mobile → confirm → dialler → offer to save | Opens another app |
| "Rahul ko message bhejo ki main ghar pahunch gaya hoon" | Confirm → `wa.me` with the text → "WhatsApp khul gaya hai, wahan Send dabayein" | Opens another app |
| "Rahul ko SMS bhejo ki …" | Confirm → `sms:` link → "Messages app khul gaya hai, wahan Send dabayein" | Opens another app |
| "Emergency" / "Police bulao" / tile | Confirm → dialler with 112 | Opens another app |
| "YouTube kholo", "Shorts kholo" | Opens YouTube / Shorts | Opens another app |
| "YouTube par Hanuman Chalisa chalao" (12 curated devotional favourites, Hindi/English/Hinglish spellings) | Opens that video's watch page: "YouTube khul gaya hai, video chalne wala hai. Agar na chale to play dabayein." Never claims it is playing | Opens another app |
| "YouTube par Kishore Kumar ke gaane chalao" (anything not curated) | Opens YouTube search results: "Ye search results hain, apna video chunkar tap karein." | Opens another app |
| "Spotify par Arijit Singh ke gaane chalao" (10 curated artists) | Opens the artist's Spotify page: "Gaane sunne ke liye bada Play button dabayein." Anything else opens Spotify search | Opens another app |
| "Insta kholo", "Reels kholo", "Gmail kholo", "WhatsApp web kholo" | Opens the site; unknown sites fall back to a Google search | Opens another app |
| "WhatsApp status kholo" | Opens WhatsApp and says "Neeche Status tab dabayiye" (there is no direct status link) | Opens another app |
| "Google par weather search karo" | Opens Google search | Opens another app |
| "Gwalior station ka raasta" | Opens Google Maps directions | Opens another app |
| "Rahul ka number 9876543210 save karo" | Full-screen Haan/Nahi with name and number → saved in this browser → read back → "Rahul save ho gaya" | Working |
| Contacts → "Import contacts" (.vcf / Google .csv) | Parsed on the device, never uploaded → "X contacts import hue, Y chhod diye" | Working |
| "Mummy ko call karo", "bete ko message bhejo" | Uses the relation label you set on a contact (beta, beti, papa, mummy, pati/patni, bhai, behen, pota/poti, doctor, dost) | Opens another app |
| "Kal subah 7 baje dawa ki yaad dilana" | Confirm → saved in this browser → read back → "Reminder set" | Working (only while the app is open) |
| "Mere reminders dikhao" | Lists reminders, with remove buttons | Working |
| "Abhi kitna time hua hai?", "Aaj kaunsa din hai?" | Answered on the device | Working |
| "Tum kya kar sakte ho?" | Lists abilities with three tappable examples | Working |
| "Aaj ka mausam kaisa hai?" (general questions) | Does **not** invent an answer; opens a Google search | Opens another app |
| "Brightness kam karo" / "badhao" | Dims the **app** only: "App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye." | Working (app only) |
| "Mujhe bolkar nahi, screen par jawab do" | Captions-only: no speech, everything on screen | Working |

The main screen is kept simple: a big status orb (mic) with the wake-word hint, the "You said / I
understood / action card" area, the text box, and one bottom bar with the eight daily tasks —
**Call, WhatsApp, YouTube, Shorts, Reels, Google, Reminder, Emergency** — each working by touch and by
voice in Hindi, Hinglish and English. History and Settings (speech, captions-only, contacts,
reminders, voice) sit behind two small buttons.

### Accessibility modes (combine freely, change any time in Settings)

A first-run setup asks for the language (big buttons) and how you want to use SunoSaathi. It works by
touch, keyboard (1–4 toggle modes, Enter starts) and can be read aloud. Text size (100–200%) and a
high-contrast black-and-yellow theme are also there. Everything is remembered in this browser.

| Mode | What it does | Honest limits |
|---|---|---|
| **Hands-free** | Wake word + auto-listening sessions, Haan/Nahi by voice, every control ≥ 72px, keys: Space = mic, Y/N, Esc = stop, 1–8 = bottom tasks | Only while the tab is open in Chrome; Chrome may need one tap before the mic opens on page load (the app says so) |
| **Screen-reader friendly** | Landmarks, one live region announcing every state, focus moves to results and to the confirmation (Haan), descriptive button labels, keyboard-only use end to end | Designed for VoiceOver/NVDA; not yet fully tested with them |
| **Captions-only** | No speech at all; live transcript of what you say; status chip with icon, colour and text; full-screen flashing reminder alert; text box always visible | Speech recognition still needs Chrome; typing always works |
| **Simple (elders)** | Big language buttons, one big mic, six tasks only (Call, WhatsApp, YouTube, Google, Reminder, Emergency), short polite "aap" replies, slower speech | — |

### Curated YouTube videos and Spotify artists

SunoSaathi has no API key, so it cannot search YouTube or start Spotify playback itself. For common
requests it keeps a small, checked list instead: `web/src/data/youtubeVideos.ts` (12 devotional
favourites, all from official channels such as T-Series Bhakti Sagar) and
`web/src/data/spotifyArtists.ts` (10 artists). Every ID was checked with YouTube's / Spotify's oEmbed
endpoint and its title confirmed; never add an ID without the same check. Browsers may block
autoplay, so the app always says to press Play if the video does not start, and never says that
anything is playing.

### Importing contacts (keyless, on the device)

A web page cannot read the phone's address book by itself. Instead you give SunoSaathi a copy, once:
Settings → Contacts → **Import contacts**. The file is read in the browser and never uploaded; this
is a one-time copy, not a sync, so later changes on the phone do not appear until you import again.

- **Formats:** vCard `.vcf` (2.1, 3.0, 4.0, including folded lines and quoted-printable Hindi names)
  and Google Contacts `.csv`. Several numbers per contact are kept (an Indian mobile is used for
  calls, the rest are shown). Numbers are normalised to E.164 with +91 as the default
  (`+91 98765 43210`, `098765 43210`, `98765-43210` → `+919876543210`); contacts without a valid
  number, toll-free/short codes and numbers already saved are skipped, and the app shows
  "X contacts import hue, Y chhod diye". Duplicates are merged by number.
- **Limit:** at most 2000 contacts in total (files up to 5 MB). The list shows 50 at a time with a
  search box.
- **Relations:** each contact has a "Rishta" picker (son, daughter, father, mother, wife, husband,
  brother, sister, grandchild, doctor, friend), so "papa ko call karo" works with imported contacts.
  Saying "Papa ka number … save karo" sets it automatically.
- **Android Chrome:** a **Phone se chunein** button uses the Contact Picker API
  (`navigator.contacts.select`, HTTPS or localhost only); you pick which contacts to share. Other
  browsers show a one-line explanation instead.

How to export a file:

- **Google Contacts** (Android phones usually sync here): open contacts.google.com on a computer →
  Export (left menu, or ⋮) → choose **Google CSV** or **vCard (for iOS Contacts)** → Export.
- **iPhone:** Contacts app → Lists → long-press **All Contacts** (or select contacts) → Export →
  save the `.vcf` to Files, then pick it in SunoSaathi. On a Mac: Contacts app → select all →
  File → Export → Export vCard. On icloud.com/contacts: select all → ⋯ → Export vCard.
- **Android (Contacts app):** Contacts → Fix & manage (or ⋮ → Settings) → **Export to file** →
  save the `.vcf`, then pick it in SunoSaathi (or use **Phone se chunein** in Chrome).

### Pop-ups and links

Browsers only let a page open a new tab, the dialler or the SMS app right after a real tap. After a
voice command there is no tap, so SunoSaathi checks first (`navigator.userActivation`): if the browser
would block it, the card says so, speaks "Yahan dabakar kholiye", and shows one big link — tapping it
opens the page. The app never navigates its own tab. The first time a pop-up is blocked, a help card
explains: Chrome address bar → pop-up icon → **Always allow** for this site, after which links open
by themselves. Instagram Reels may ask you to log in; the app says so and never claims a particular
Reel or Status was opened.

## Hands-free voice

1. Press **"Sunna shuru karo"** once (Chrome needs one click before it allows the microphone).
2. Say **"SunoSaathi"** (also heard: "suno saathi", "suno sathi", "सुनो साथी", "सुनो सारथी", "hey suno
   saathi") — alone, or followed by the command: "SunoSaathi, Rahul ko call karo".
3. A conversation session starts. The mic re-opens after every spoken reply, so the number step and
   Haan/Nahi are answered by voice without touching anything.
4. The session ends when the task is done, on "bas / band karo / ruko / stop / रुको / बस", or after
   20 seconds of silence. Then it waits for the wake word again.

- **Only while the tab is open in Chrome.** A web page cannot listen in the background, when the
  tab is closed, or on the lock screen, and SunoSaathi never claims to. A red "Mic chalu" bar is
  always visible while the mic is open; the big stop button or **Esc** closes it.
- Recognition is fully stopped before SunoSaathi speaks, so it never hears itself, and reopens only
  500 ms after speech ends (Bluetooth earphones switch to low-quality call mode when the mic opens,
  which used to garble the end of replies). Replies are spoken in short chunks, one at a time, each
  with a safety timeout, and the words being spoken are shown on screen. Results Chrome marks as
  low-confidence get one "Dobara boliye".
- **Earphone mode** (Settings, off by default): replies are spoken shorter (first two sentences;
  the full reply stays on screen) and the mic waits 1.2 s before reopening. It is not switched on
  automatically: a web page cannot reliably tell that the audio output is Bluetooth.
- **Bluetooth earphones, the real cause:** Chrome's speech recognition always uses the system's
  default microphone; a web page cannot choose it. If that is the earbuds, every time the mic opens
  they drop from stereo playback (A2DP) to the low-quality headset profile (HFP) and switch back when
  it closes, which takes a moment and garbles speech. SunoSaathi cannot fix Bluetooth audio quality.
  What helps: in the Mac/phone Sound settings, set **Input to the built-in microphone** and
  **Output to the earphones** (Mac: System Settings → Sound → Input → MacBook Microphone). Settings
  has an "Earphone tip" card with this, and once mic permission is given, if the default
  microphone's name looks like Bluetooth earphones (AirPods, Buds, boAt, JBL…), a dismissible banner
  shows the tip once. It never changes any setting by itself.
- **Screen-only replies:** turn off "Bolkar jawab" in Settings (or tap the banner's button), or use
  Captions-only mode. Nothing is spoken, the mic is never closed for speech, and every reply,
  question and confirmation stays on screen, with Haan/Nahi still working by voice, touch and keys.
- Chrome ends recognition on its own (silence, time limits, network blips); SunoSaathi restarts it
  with a short back-off. If mic permission is denied it stops and says so.
- No audio is recorded or stored. Speech outside a session is only checked for the wake word and is
  never displayed.

## Honesty and safety rules

- Calls, WhatsApp, SMS, 112 and reminders **always** need a full-screen Haan/Nahi confirmation
  (touch, keyboard Y/N/Esc, or voice). Nothing runs before it.
- Status messages say what actually happened ("Dialler khul gaya hai"), never that a call was
  placed or a message was sent — a browser cannot know.
- If the browser blocks a new tab (common after a voice command), the app says so and shows a button.
- No voice recordings are stored. Contacts and reminders live only in this browser's localStorage.
  Demo contacts (Rahul, Sunita, Doctor Sharma) have fictional numbers and are labelled "Demo".
- A browser cannot read your phone's contacts, messages or screen, and SunoSaathi never claims to.
  Imported contacts are a one-time copy from a file you pick (or contacts you choose in Android
  Chrome's picker); the app says "import hue", never "synced".

## Language policy

Exactly three languages: **Hindi (hi-IN), English (en-IN), Hinglish**. No others are supported.

- **Recognition:** Hindi and Hinglish use `hi-IN` (it handles code-mixed speech and returns a mix of
  Devanagari and Roman words); English uses `en-IN`.
- **Normalisation:** Devanagari is transliterated to Roman, then spellings are reduced to a phonetic
  key, so "व्हाट्सऐप" = "WhatsApp", "राहुल" = "Rahul" = "Rahool". Fillers (arre, zara, na, ji) are ignored.
- **Spoken replies:** the best female Hindi voice is picked automatically — "Google हिन्दी", then
  "Lekha", then any hi-IN female voice, then an en-IN female voice — at rate 0.95, pitch 1.05, one
  sentence at a time for natural pauses. Hindi and Hinglish replies are **spoken in Devanagari** (the
  Hindi version of the same reply) while Hinglish stays in Roman on screen. Names and search words
  you said are kept as you said them. A voice settings panel lets you pick a voice, change speed and
  preview.
- **No Hindi voice installed?** The app says so. Hinglish then speaks the Roman text with an en-IN
  voice; Hindi replies are shown as text only. On a Mac: System Settings → Accessibility → Spoken
  Content → System Voice → Manage Voices → Hindi, then reopen Chrome.

## Limits

- Voice input needs Chrome (or Edge) and usually an internet connection; Safari is unreliable.
- Reminders ring only while SunoSaathi is open in a tab.
- Contact names are matched strictly: one-letter slips with the same first letter ("Rahil") are
  confirmed with "Did you mean Rahul?"; anything further ("Shaurya" vs "Sharma") is not matched.

### Future work: needs a native Android app

These are **not possible in a browser** and are on the roadmap (see [ROADMAP.md](ROADMAP.md)):
changing the device's brightness, flashlight, volume, reading and syncing the phone's contacts automatically, placing calls
directly (without the dialler), wake word and lock-screen use.
