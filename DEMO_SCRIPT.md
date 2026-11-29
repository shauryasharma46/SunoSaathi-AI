# SunoSaathi demo script (2 min 50 s)

Seven parts, in the app's default language, Hinglish. **Bold quotes** are what you say to the app.
*Italics* are what you say to the audience. Times are cumulative.

## Before you start (not timed)

- Run `docker compose up --build` from a fresh clone and open **http://localhost:3000** in Chrome on
  a Mac. Allow the microphone when Chrome asks.
- Chrome address bar → pop-up icon → **Always allow** for localhost, so links open after voice
  commands. Otherwise the app shows a "tap to open" link, which is honest but slower to demo.
- Use the **built-in Mac microphone** (System Settings → Sound → Input). Bluetooth earbuds as the mic
  garble the replies; see README.
- Install a Hindi voice (System Settings → Accessibility → Spoken Content → Manage Voices → Hindi).
- Have `web/src/state/__fixtures__/sample.vcf` in Downloads.
- Open Firefox or Safari with the same URL in a second window, for part 7.
- Reset the app: DevTools → Application → Storage → **Clear site data**, then reload. The first-run
  screen appears.
- On a Mac, `tel:` links open a FaceTime prompt. Press **Cancel**: no call is made and the demo
  numbers are fictional.

## 0:00–0:20 · 1. Language pick and mode

*"SunoSaathi is a voice-first assistant in Hindi, English and Hinglish, for people who find phone
screens hard: motor disabilities, low vision, hearing loss, or first-time users."*

- On "SunoSaathi ko apne hisaab se chuniye": tap **Hinglish**, then tick **Bina haath (Hands-free)**,
  then press **Shuru karein**.

*"Three languages only, and we say so. The buttons are big, and every one also works from the keyboard."*

## 0:20–0:55 · 2. Hands-free call, Haan by voice

- Press **Sunna shuru karo** once. The red "Mic chalu" bar appears.
- Say: **"SunoSaathi, Rahul ko call karo."**
- The screen shows You said / I understood, then the full-screen **"Rahul ko call karein?"** with
  the number. The app says "Rahul ko call karein? Haan ya Nahi?"
- After it finishes speaking (about half a second), say: **"Haan."**
- The dialler opens (FaceTime prompt on a Mac: Cancel). The card reads **"Dialler khul gaya hai —
  Rahul. Wahan call button dabaiye."**

*"Nothing sensitive happens before Haan, whether you say it, tap it or press Y. And it never says
'call ho gaya': it can only open the dialler, so that's exactly what it tells you."*

## 0:55–1:20 · 3. WhatsApp message

- Say: **"SunoSaathi, Rahul ko message bhejo ki main ghar pahunch gaya hoon."**
- The confirm screen shows the number and the message. Say: **"Haan."**
- A WhatsApp link (`wa.me`) opens with the text filled in; on a Mac it offers WhatsApp Desktop or
  WhatsApp Web. The card reads **"WhatsApp khul gaya hai, wahan Send
  dabayein."**

*"A browser can't send WhatsApp messages for you, so it doesn't pretend to. You press Send."*

## 1:20–1:45 · 4. Reminder

- Say: **"SunoSaathi, kal subah 7 baje dawa ki yaad dilana."**
- Confirm screen: when "kal subah 7:00 baje", what "dawa". Say: **"Haan."**
- The card reads "Reminder set: kal subah 7:00 baje — dawa. Yaad tabhi dilaunga jab SunoSaathi
  khula ho."

*"It says 'set' only after the reminder is saved and read back, and it tells you the limit: it rings
only while the app is open."*

## 1:45–2:05 · 5. Captions-only mode

- Say: **"SunoSaathi, mujhe bolkar nahi, screen par jawab do."**
- The card reads "Ab jawab sirf screen par dikhenge." From now on, nothing is spoken.
- Say: **"SunoSaathi, abhi kitna time hua hai?"** The answer appears only on screen, and the live
  transcript shows what was heard.

*"For Deaf and hard-of-hearing users: every reply and every state is on screen, and reminders flash
the whole screen. Turning speech off is also the fallback when Bluetooth audio is glitchy."*

## 2:05–2:30 · 6. Contacts import

- Press **Settings** → **Contacts** → **File se import karein (.vcf / .csv)** → pick `sample.vcf`.
- The status reads **"5 contacts import hue, 3 chhod diye (bina sahi number ya pehle se saved)."**
  The Hindi name सुनीता शर्मा appears in the list.
- Close the sheet. Type or say: **"Papa ko call karo"**. The confirm screen shows Papa and
  +91 98765 33333. Say or tap **"Nahi"**; the card reads "Theek hai, kuch nahi kiya."

*"A web page can't read your phone's contacts. You export a file from Google Contacts or your
iPhone, and it's read on the device, never uploaded. It's a copy, not a sync, and we say
'import hue', never 'synced'."*

## 2:30–2:50 · 7. The Limited fallback

- Switch to the Firefox or Safari window.
- The badge says **Limited**, and the mic button is disabled with the reason: this browser can't
  recognise speech.
- Type **"Rahul ko call karo"** and press Enter. The same confirm screen appears; tap **Nahi**.

*"If voice isn't available, it says Limited and everything still works by typing and buttons. It
never pretends to listen. No API keys, no accounts, and it runs with one Docker command. Thank you."*

## If something goes wrong

| Problem | What to do |
|---|---|
| A link didn't open after a voice command | Tap the big link on the card (pop-ups were blocked) |
| "Samajh nahi aaya" | Repeat the line exactly, or type it |
| The reply sounds garbled | You're on Bluetooth earbuds as the mic: switch Input to the built-in mic |
| No Hindi voice | Replies speak in English-accented Roman; the status says so |
