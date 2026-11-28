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
| "YouTube kholo", "Shorts kholo", "Hanuman Chalisa YouTube par lagao" | Opens YouTube / Shorts / search results | Opens another app |
| "Insta kholo", "Reels kholo", "Gmail kholo", "WhatsApp web kholo" | Opens the site; unknown sites fall back to a Google search | Opens another app |
| "WhatsApp status kholo" | Opens WhatsApp and says "Neeche Status tab dabayiye" (there is no direct status link) | Opens another app |
| "Google par weather search karo" | Opens Google search | Opens another app |
| "Gwalior station ka raasta" | Opens Google Maps directions | Opens another app |
| "Kal subah 7 baje dawa ki yaad dilana" | Confirm → saved in this browser → read back → "Reminder set" | Working (only while the app is open) |
| "Mere reminders dikhao" | Lists reminders, with remove buttons | Working |
| "Abhi kitna time hua hai?", "Aaj kaunsa din hai?" | Answered on the device | Working |
| "Tum kya kar sakte ho?" | Lists abilities with three tappable examples | Working |
| "Aaj ka mausam kaisa hai?" (general questions) | Does **not** invent an answer; opens a Google search | Opens another app |
| "Brightness kam karo" / "badhao" | Dims the **app** only: "App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye." | Working (app only) |
| "Mujhe bolkar nahi, screen par jawab do" | Captions-only: no speech, everything on screen | Working |

Also: 8 big tiles (Call, WhatsApp, YouTube, Google, Maps, Reminder, Emergency 112, SMS), shortcuts
(Instagram, Reels, Shorts, WhatsApp Status), a fixed bottom bar (Call, WhatsApp, YouTube, Home), a
contacts screen (name, number, nicknames such as "bete" or "maa"), spoken replies with an on/off
switch, live captions of your speech, and a history of earlier commands.

## Honesty and safety rules

- Calls, WhatsApp, SMS, 112 and reminders **always** need a full-screen Haan/Nahi confirmation
  (touch, keyboard Y/N/Esc, or voice). Nothing runs before it.
- Status messages say what actually happened ("Dialler khul gaya hai"), never that a call was
  placed or a message was sent — a browser cannot know.
- If the browser blocks a new tab (common after a voice command), the app says so and shows a button.
- No voice recordings are stored. Contacts and reminders live only in this browser's localStorage.
  Demo contacts (Rahul, Sunita, Doctor Sharma) have fictional numbers and are labelled "Demo".
- A browser cannot read your phone's contacts, messages or screen, and SunoSaathi never claims to.

## Language policy

Exactly three languages: **Hindi (hi-IN), English (en-IN), Hinglish**. No others are supported.

- **Recognition:** Hindi and Hinglish use `hi-IN` (it handles code-mixed speech and returns a mix of
  Devanagari and Roman words); English uses `en-IN`.
- **Normalisation:** Devanagari is transliterated to Roman, then spellings are reduced to a phonetic
  key, so "व्हाट्सऐप" = "WhatsApp", "राहुल" = "Rahul" = "Rahool". Fillers (arre, zara, na, ji) are ignored.
- **Spoken replies:** Hindi uses a `hi-IN` voice. Hinglish replies are Roman text read by an `en-IN`
  voice (Hindi voices read Roman text badly). Limit: the Hinglish accent sounds Indian-English. If no
  suitable voice exists, the app shows **Limited** and replies as text only.

## Limits

- Voice input needs Chrome (or Edge) and usually an internet connection; Safari is unreliable.
- Reminders ring only while SunoSaathi is open in a tab.
- Contact names are matched strictly: one-letter slips with the same first letter ("Rahil") are
  confirmed with "Did you mean Rahul?"; anything further ("Shaurya" vs "Sharma") is not matched.

### Future work: needs a native Android app

These are **not possible in a browser** and are on the roadmap (see [ROADMAP.md](ROADMAP.md)):
changing the device's brightness, flashlight, volume, reading the phone's contacts, placing calls
directly (without the dialler), wake word and lock-screen use.
