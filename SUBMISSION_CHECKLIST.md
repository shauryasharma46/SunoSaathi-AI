# Submission checklist

Tick each box before submitting. Commands assume macOS/Linux with Git and Docker.

## Hard rules (breaking one fails the submission)

- [ ] **Clean clone runs with no `.env` and no keys**
  ```bash
  cd "$(mktemp -d)"
  git clone https://github.com/shauryasharma46/SunoSaathi-AI.git && cd SunoSaathi-AI
  ls -a | grep -c '^\.env$'          # must print 0
  docker compose up --build -d
  sleep 20
  curl -s localhost:3000 | grep -o 'SunoSaathi' | head -1     # SunoSaathi
  curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/healthz   # 200
  curl -s localhost:3000/healthz                                    # {"ok":true}
  docker compose down
  ```
  If port 3000 is busy, stop the other container first (`docker ps`).
- [ ] **Port 3000 shows the real SunoSaathi screen** in Chrome, not a default page.
- [ ] **No secrets committed:**
  `git grep -nIE '(sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|api[_-]?key\s*[:=]\s*["'\''][^"'\'' ]{12,})'`
  prints nothing, and `.env.example` holds placeholders only.
- [ ] **No keys in frontend code:** `grep -rn "LLM_API_KEY\|apiKey" web/src` finds nothing.
- [ ] **Exactly three languages:** only `hi`, `en`, `hinglish` in `web/src/i18n/types.ts`; the docs
  never claim others.
- [ ] **No WCAG compliance or certification claim:**
  `git grep -niE 'wcag|certif' -- '*.md' web/src` shows only "not certified" style lines
  (and the honesty test that forbids the words).

## Quality

- [ ] `npm install && npm test` passes (727 web + 7 server tests at the time of writing).
- [ ] `npm run build` succeeds with no TypeScript errors.
- [ ] `git status` is clean and `git log` has small, clear commits; nothing was force-pushed.

## Honesty in the product (check by hand in Chrome)

- [ ] Call, WhatsApp, SMS, 112, reminder and contact save each show the full-screen Haan/Nahi
  first, and it works by voice, tap and keyboard (Y / N / Esc).
- [ ] The statuses read "Dialler khul gaya hai…" and "WhatsApp khul gaya hai, wahan Send dabayein."
  They never say a call was placed or a message sent.
- [ ] A blocked pop-up shows a tap-to-open link, never "opened".
- [ ] "Aaj ka mausam kaisa hai?" opens a Google search and invents no answer.
- [ ] "YouTube par Hanuman Chalisa chalao" says "video chalne wala hai. Agar na chale to play
  dabayein."
- [ ] Brightness says "App ki screen dim ki hai…"; WhatsApp status says "Neeche Status tab
  dabayiye".
- [ ] A reminder says "set" only after saving, and the UI says it rings only while the app is open.
- [ ] Contact import says "X contacts import hue", never "synced".
- [ ] Firefox or Safari shows **Limited** and typing still works.
- [ ] Demo contacts are labelled "Demo".

## Accessibility (by hand)

- [ ] Keyboard only: Tab through everything, focus is visible, Esc closes dialogs, and focus
  returns to where it was.
- [ ] Text size 200% (Settings): no horizontal scrolling on the main screen, Settings, Contacts or
  the confirmation dialog.
- [ ] High-contrast theme is readable.
- [ ] VoiceOver (Cmd+F5) reads the confirmation title and the Haan/Nahi buttons.

## Docs present and current

- [ ] README.md: clean-clone steps, feature labels, Limited fallback, limits, three-language
  policy, contacts import.
- [ ] ARCHITECTURE.md, ROADMAP.md, DEMO_SCRIPT.md (under 3 minutes, rehearsed once with a timer),
  PITCH_DECK.md (population figures checked against their sources).
- [ ] CLAUDE.md rules still match the code (intent list includes `save_contact` and
  `open_spotify`).

## Demo day

- [ ] Fresh `docker compose up --build`; Chrome pop-ups allowed for localhost.
- [ ] Mac input set to the built-in microphone; Hindi voice installed.
- [ ] `sample.vcf` in Downloads; second browser (Firefox or Safari) open for the Limited part.
- [ ] Site data cleared so the first-run screen shows.
