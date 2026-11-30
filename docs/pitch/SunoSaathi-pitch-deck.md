# SunoSaathi pitch deck

Text version of `SunoSaathi-pitch-deck.pdf` (6 slides). The figures and their sources are checked in
[SOURCES.md](SOURCES.md).

---

## Slide 1 · SunoSaathi

**"Aap bolo, phone samjhe"**: you speak, the phone understands.

An accessibility-first voice and text assistant that turns one sentence in Hindi, English or
Hinglish into a real action on the phone.

- **Team:** Shaurya
- **GitHub:** github.com/shauryasharma46/SunoSaathi-AI
- Runs with one Docker command. No API keys, no accounts.

---

## Slide 2 · Problem and solution

### Phones expect sharp eyes, steady hands and English

**The problem**

- Small text, precise taps and English menus shut out many people.
- Calling family or setting a medicine reminder takes many small steps.
- Voice assistants guess, and rarely say what they could not do.

**SunoSaathi**

- Say one sentence in Hindi, English or Hinglish.
- See what it understood; confirm Haan/Nahi by voice, touch or keyboard.
- It opens the dialler, WhatsApp or a reminder, and says honestly what happened.

**Flagship example**

"Mere bete Rahul ko call lagao" → full-screen confirmation: "Rahul ko call karein? Haan ya Nahi?"
→ "Haan" → the dialler opens: "Dialler khul gaya hai. Wahan call button dabaiye."

---

## Slide 3 · Who it is for

### Four groups, millions of people

- **Motor disability:** hands-free use, voice for every step, big targets.
- **Blind and low vision:** spoken replies, screen-reader friendly mode.
- **Deaf and hard of hearing:** captions-only mode, everything on screen.
- **Elderly, low digital literacy:** simple mode, their own language.

| Figure | What it counts | Source |
|---|---|---|
| 2.68 crore | People with disabilities (2.21% of the population) | Census of India 2011 |
| 13.8 crore aged 60+ | In 2021, projected 19.4 crore by 2031 | NSO, *Elderly in India 2021* |
| 13% rural · 37% urban | People aged 5+ who could use the internet | NSS 75th round, 2017–18 |
| 52.8 crore | Hindi speakers, including languages grouped under Hindi | Census of India 2011 |

The groups overlap, so we never add them up.

---

## Slide 4 · What it depends on

### No paid service, no API key today

| Dependency | Cost today | If it gets costly or stops working |
|---|---|---|
| Browser speech recognition (Chrome) | Free in Chrome | The app shows "Limited" and keeps working by typing and buttons. Later: on-device speech in an Android app. |
| Browser speech synthesis (system voices) | Free, built into the OS | Replies stay on screen (captions-only). The app says when a voice is missing. |
| Optional AI model | ₹0, not used in the current demo | Nothing changes: it is an unused stub, and the rule-based engine is the main path. |
| Hosting (Docker / Node) | A small server or free static host | A static app plus a tiny server, no database: moves to any host in minutes. |

The rule-based engine runs in the browser, and every action also works by text and buttons, so the
app stays usable.

---

## Slide 5 · Launch plan

### Start small, with real users

**Phase 1 · Pilot (months 1–3)**
- Host on HTTPS so the mic works on phones.
- Reach first users through families and a few NGOs: disability and senior-citizen organisations.

**Phase 2 · Android (months 4–9)**
- Android app on the same engine: lock-screen start, phone contacts, reminders when closed.

**Phase 3 · Grow (after the pilot)**
- Partner NGOs help set it up; more languages only after native-speaker review.

**Pilot goal:** 100 users in 90 days, with at least 70% first-try success on call, WhatsApp and
reminder tasks.

---

## Slide 6 · Honest status

### What works today, and what is next

**Works today**
- Voice and text commands in Hindi, English and Hinglish.
- Haan/Nahi before every call and WhatsApp. WhatsApp is opened, never "sent" by us.
- Reminders while the app is open; captions-only mode.
- Contacts import (.vcf / .csv), read on the device.
- Docker run from a clean clone, no keys.

**Not yet**
- Wake word outside the open tab, and lock-screen start.
- Android app.
- More languages: only these three are supported.
- Testing with real users. No accessibility certification is claimed.
