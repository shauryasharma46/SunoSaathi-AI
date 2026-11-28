# SunoSaathi — "Aap bolo, phone samjhe"

An accessibility-first voice and text assistant in **Hindi, English and Hinglish**, designed for
people with motor disabilities, blind and low-vision users, Deaf and hard-of-hearing users, and
elderly users.

> Work in progress. A full README (features, limits, language policy) comes in the documentation phase.

## Run (no `.env`, no API keys needed)

```bash
git clone https://github.com/shauryasharma46/SunoSaathi-AI.git
cd SunoSaathi-AI
docker compose up --build
```

Open http://localhost:3000. Use Chrome for voice features.

## Develop

```bash
npm install
npm test
npm run build && npm start   # http://localhost:3000
```
