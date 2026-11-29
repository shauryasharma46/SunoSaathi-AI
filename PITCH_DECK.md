# SunoSaathi pitch deck

Four slides. Each has the slide text and what to say. Population figures are from public government
sources, rounded, and the groups overlap, so **do not add them up**. Check each figure against its
source before presenting.

---

## Slide 1 · The problem and our solution

**Title:** Aap bolo, phone samjhe. You speak, the phone understands.

**Problem**
- Smartphones assume you can see small text, tap precisely, read English menus and hear replies.
- Calling a relative, sending a WhatsApp message or setting a medicine reminder takes 5–10 small
  taps in an English-first interface.
- Voice assistants exist, but they mostly answer questions in English. They often guess instead of
  confirming, and they rarely say plainly what they could not do.

**Solution: SunoSaathi**
- One sentence in Hindi, English or Hinglish: "Mere bete Rahul ko call lagao".
- A voice-first **action** assistant. It shows what it understood, asks Haan/Nahi on a full screen
  before anything sensitive, and then opens the dialler, WhatsApp, YouTube, Maps or a reminder.
- Honest by design: "Dialler khul gaya hai, wahan call button dabaiye", never "call ho gaya".
  General questions open a Google search instead of an invented answer.
- Four modes that combine: Hands-free, Screen-reader friendly, Captions-only, Simple (elders).
- Runs in Chrome with no account and no API key; one Docker command for a clean install.

**Say:** "We didn't build a chatbot. We built the shortest honest path from one spoken sentence to
the action, with a confirmation that works by voice, touch or keyboard."

---

## Slide 2 · Who it is for, and how many

**Designed for** (not yet certified or field-tested with them):

| Group | Scale in India | Source |
|---|---|---|
| People with disabilities (all types) | ≈ 2.68 crore (26.8 million), 2.2% of the population | Census of India 2011 |
| Older people (60+) | ≈ 13.8 crore (138 million) in 2021, projected ≈ 19.4 crore by 2031 | MoSPI, *Elderly in India 2021* |
| People who speak Hindi as their mother tongue | ≈ 52.8 crore (528 million), about 44% | Census of India 2011 (language data) |
| Low digital literacy | About 1 in 5 people aged 5+ could use the internet in 2017–18 (lower in rural areas) | NSS 75th round, 2017–18 |

- **Primary users:** people with motor disabilities (hands-free), blind and low-vision users
  (voice + screen reader), Deaf and hard-of-hearing users (captions-only), elderly first-time
  smartphone users (simple mode).
- **Secondary users:** family members who set it up (contacts import, relation labels such as
  "beta" and "mummy"), and NGOs and caregivers who support these users.
- The 2011 census figures are old and widely believed to undercount disability. We use them as a
  floor, not a market size.

**Say:** "These groups overlap, so we don't add them up. Even a small share is millions of people
for whom 'just tap the icon' doesn't work."

---

## Slide 3 · Dependencies: cost and failure plan

Today the app has **no paid dependency and no API key**. Everything it relies on:

| Dependency | Used for | Cost today | If it gets costly or stops working |
|---|---|---|---|
| Chrome's Web Speech API (speech recognition by Google's service) | Understanding speech | Free in Chrome | The app already detects this and shows **Limited**: typing and buttons keep working. Plan: an on-device recogniser in the Android app (Android's offline speech engine), or a paid speech-to-text API behind our server with a usage cap |
| Browser / OS text-to-speech voices | Spoken replies | Free, built into the OS | If a voice is missing, replies are shown on screen (captions); the app says so |
| Link schemes: `tel:`, `sms:`, `wa.me`, YouTube, Spotify, Google Search and Maps URLs | Handing off to other apps | Free, public URLs, no keys | Every link is built in one file (`actions/links.ts`), so a change is a one-line fix. If `wa.me` stopped working, WhatsApp falls back to opening the app; the dialler and SMS are phone standards |
| Curated YouTube/Spotify IDs | Opening a specific video or artist | Free; checked when added, not at runtime | A removed video shows YouTube's own error. Every request also has a search fallback |
| Google Fonts | Devanagari typeface | Free | System fonts are used automatically |
| Hosting (Node + Docker, static files) | Serving the app | Any small server or free static hosting; HTTPS needed for the mic on phones | It's a static bundle plus a 50-line server, so it moves to any host in minutes. No database to migrate |
| Optional LLM route (`/api/intent`) | Not used today | Zero (it's a stub) | Designed as optional: the rule engine is the primary path, so if an AI provider gets expensive or goes down, users notice nothing |

**Say:** "The core runs in the user's browser for free. The one external piece that matters is
speech recognition, and we already handle it disappearing: the app says Limited and keeps working
by text."

---

## Slide 4 · Launch plan

**Phase 0: now (done)**
- Working web app with ~730 automated tests and a clean-clone Docker run; honest labels for every
  feature (Working, Opens another app, Demo only).

**Phase 1: pilot, first 3 months**
- Host on HTTPS so the mic works on Android phones.
- Recruit 20–30 users through disability and senior-citizen organisations, with consent: blind and
  low-vision, Deaf and hard-of-hearing, motor-impaired, and elderly first-time users.
- Measure task completion (call, WhatsApp, reminder) without help, error and "samajh nahi aaya"
  rates (only counts, no recordings), and what confused people.
- Fix what they find; test with TalkBack, VoiceOver and NVDA.

**Phase 2: Android app, months 4–9**
- Kotlin app reusing the same engine and string tables: lock-screen assistant, native contact
  access, direct calls after Haan, system reminders, on-device speech.
- Free for individual users. Distributed through the Play Store and through partner organisations
  that help set it up for their members.

**Phase 3: grow carefully**
- More Indian languages, one at a time, after native-speaker review.
- Optional WebAuthn/PIN for shared phones.
- Funding options to explore: accessibility grants, CSR programmes, and paid setup/support for
  NGOs. Users are never charged and there are no ads.

**What we will not claim until it is true:** certification against an accessibility standard,
support for more than three languages, or background/lock-screen listening on the web.

**Say:** "Next we need real users. The pilot decides what goes into the Android app."
