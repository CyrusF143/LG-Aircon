# AirCon Monitor

A web app for an LG ThinQ aircon: live status, hourly / daily / monthly energy use, the aircon's share of your electricity bill, and an AI assistant that answers questions about your usage.

Built with **Vue 3 + Vite**, **Tailwind CSS v4**, **reka-ui** and **lucide** icons, with **Firebase** for sign-in and storage. Light and dark themes; on phones navigation moves to a bottom tab bar.

## Features

- **Sign in** with Google or email/password (Firebase Auth), then connect LG ThinQ with a Personal Access Token (PAT).
- **Dashboard**: power, mode, room and target temperature, fan, today's energy and an estimated cost, refreshed every minute while the page is visible.
- **Energy**: hourly (with an LG account connected), daily (up to 32 days) and monthly (up to 24 months) usage as a chart or table, with step-through ranges.
- **Billing**: enter your household bill and kWh for a period to get the aircon's share; saved bills show totals, a cost chart, image download and CSV export.
- **Device**: device details, every live reading, and the LG account connection for hourly data.
- **AI Insights**: a chat (CopilotKit + Google Gemini) that sees your period's usage, live status, saved bills, the weather, recent chats and your uploaded documents, and can draw charts and tables in the conversation.
- **Knowledge base**: upload manuals or rate sheets (PDF, Word, images); PDF and Word text is indexed so the AI can quote it.

## Requirements

- **Node.js 20 or newer** (`node -v`)
- A **Personal Access Token** from [connect-pat.lgthinq.com](https://connect-pat.lgthinq.com) and an LG aircon registered to that account
- For AI Insights: a free **Gemini API key** ([Google AI Studio](https://aistudio.google.com/apikey)), saved in the app under Settings → AI
- For AI Insights, the knowledge base and hourly energy: the **backend in `server/`** (see below), which needs a **Supabase** project

## Getting started

```bash
git clone <your-repo-url>
cd "LG Energy Monitoring"
npm install
npm run dev          # http://localhost:9000
```

In a second terminal, start the backend (needed for AI Insights, the knowledge base and hourly energy):

```bash
cd server
npm install
cp .env.example .env # fill in the values, see "Backend" below
npm start            # http://localhost:4000
```

The rest of the app (dashboard, daily/monthly energy, billing) works without the backend.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 9000 (also reachable from your LAN, for testing on a phone) |
| `npm run build` | Production build into `dist/spa/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests for `src/lib` (Node's built-in test runner) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `cd server && npm test` | Backend tests |

During development, `#/_ui` shows every UI component with sample data, in both themes.

## Configuration

The frontend's server URLs are set at build time in `vite.config.js`. Set an environment variable of the same name to override one:

| Variable | Dev default | Production default |
|---|---|---|
| `COPILOTKIT_RUNTIME_URL` | `http://localhost:4000/api/copilotkit` | `https://lg-aircon.onrender.com/api/copilotkit` |
| `KNOWLEDGE_API_URL` | `http://localhost:4000/api/knowledge` | `https://lg-aircon.onrender.com/api/knowledge` |
| `AC_ENERGY_SERVER_URL` | `http://localhost:4000` | `https://lg-aircon.onrender.com` |

URLs use hash routing (`/#/energy`), so `dist/spa/` can be served from any static host or folder with no rewrite rules.

## Backend (`server/`)

A separate Node/Express project. It runs the CopilotKit runtime for Gemini, stores knowledge-base files in Supabase Storage, records energy every 5 minutes, and serves hourly energy from LG's account API. Every setting is described in `server/.env.example`; the main ones:

| Variable | Purpose |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Supabase project and its secret (service-role) key. Server-side only. |
| `LG_CREDENTIALS_KEY` | 32 random bytes (base64) that encrypt saved LG account passwords and tokens. Don't change it once set. |
| `FIREBASE_PROJECT_ID` | Used to check the signed-in user on the LG account and hourly routes |
| `LG_*`, `POLL_SECRET`, `RECORDER_*` | The 5-minute energy recorder |
| `PORT` | Optional, default `4000` |

The SQL for the Supabase tables is in `server/sql/`. The Gemini key is never stored on the server: each chat request carries the user's key in a header.

**Deploying:** any Node host works (e.g. Render: build `npm install`, start `npm start`), with the variables above set in the host's settings. Point the frontend at it with the variables in [Configuration](#configuration).

## How AI Insights works

- The chat is CopilotKit's React UI, mounted inside the Vue page (`src/copilot/`, `src/components/CopilotChatMount.vue`).
- Context sent with each message: usage for the period last viewed on the Energy page (else this month), live device state, saved bills, weather (Open-Meteo), the 5 most recent saved chats, and knowledge-base excerpts.
- **Knowledge base retrieval:** uploaded PDF/Word text is split into chunks and embedded with Gemini (`gemini-embedding-001`); the chunks are stored with the document's Firestore record. Before each message, the question is embedded and the 5 closest chunks are attached as context. This happens before the model is called, not as a tool the model calls, because a follow-up tool turn triggers a "missing thought_signature" error with this Gemini/CopilotKit combination.
- Chats are saved to Firestore when you start a new chat, open another one, or leave the page.

## Project structure

```
src/
├── main.js, App.vue          # App entry
├── config.js                 # Server URLs (from vite.config.js)
├── css/app.css               # Tailwind + design tokens (light/dark)
├── components/
│   ├── ui/                   # Design-system primitives (Button, Panel, Dialog, Select…)
│   ├── layout/               # App shell: header, side drawer, bottom tab bar
│   ├── auth/ dashboard/ energy/ charts/ billing/ device/ insights/ settings/
│   └── CopilotChatMount.vue  # Mounts the React chat
├── composables/              # Data and state (useDeviceStatus, useEnergyUsage, useBills…)
├── copilot/                  # React chat tree, chart widgets, embeddings
├── lib/                      # Pure helpers with *.test.js files (format, energy, bills…)
├── pages/                    # One file per route
├── router/                   # Routes and sign-in / device guards
├── services/                 # Firebase, LG ThinQ API, backend API
└── stores/                   # Pinia: auth, selected device
server/                       # Backend (separate package.json)
docs/                         # Plans: UI redesign, solar billing
```

## Services used

| Service | Used for |
|---|---|
| Firebase Auth | Sign-in (Google, email/password) |
| Firebase Realtime Database | LG ThinQ token and AI settings, per user |
| Firestore | Saved bills, AI chats, knowledge-base records |
| LG ThinQ Connect API | Devices, live status, daily/monthly energy |
| LG account API (via `server/`) | Hourly energy |
| Google Gemini | AI chat and embeddings |
| Open-Meteo | Weather |
| Supabase | Knowledge-base files, energy recordings, encrypted LG account data |
