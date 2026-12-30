# K. Geetha Reddy – Professional Portfolio

**Software Engineering | AI/ML | IoT | Quantum Computing**  
*Student by day. Builder by night.*

Personal portfolio of K. Geetha Reddy, showcasing software engineering, AI/ML, IoT, quantum computing projects, research interests, and technical achievements. Visitors arrive inside an interactive 3D studio room rendered in Three.js and can explore Geetha's portfolio, 3D social keyboard, ASCII portrait, guestbook diary, and the **Gigi AI** companion directly from the room.

Repository: `geetha-reddy-portfolio`

---

## Main Features

- **Interactive 3D Studio Room (Three.js)**
  - Stylized miniature room with blush-pink, espresso, sage-green, and cream palette.
  - Geetha's character model with custom outfit, manicure, blinking, typing, stretching, headphone adjustment, and continuous **autonomous work-and-rest routine** (3 min coding at the desk → getting tired → checking/collecting the white cat → opening the window → 2 min cross-legged window couch relaxation with the cat and draped pink knit lap throw → returning to the desk).
  - Autonomous white cat roaming 7 room spots with sleeping, stretching, watching outside, breeze reaction, and petting/purring sounds.
  - Working window & curtains with shared open/closed state driving cloth sway, indoor breeze wisps, motes, and ambient wind audio.
  - Synchronized monitor states (idle `"LOCKED IN"` display while relaxing by the window; live programming editor while working at the desk).
  - Interactive desk lamp (Day / Evening / Night 3-state lighting), wall-mounted CD/turntable corner, personal vision board, 4 sliding desk drawers, seasonal window vistas & particles, flip desk calendar, and 4 hidden Easter eggs (sticky note, bookmark, crochet friend, Polaroid).
- **Native Portfolio (11 Sections)**
  - Hero/Introduction, About & Interests, Technical Skills & Proficiency, Education, Experience & Internship (TFI), **7 Project Showcase Pages** (with Previous/Next navigation and `Escape` return), **12-item 3D Certificates Carousel** (photo-ready placeholders awaiting real certificate photos), Achievements, Research, Competitive Programming, Resume (View PDF + Download PDF), and Contact.
- **3D Social Keyboard & Resume Key**
  - Physical interactive keycaps for Instagram, LinkedIn, GitHub, LeetCode, HackerRank, GUVI, Email, and a dedicated blush-pink **Resume** key opening the PDF in a new tab.
- **Interactive ASCII Code Portrait**
  - Colorized real-time ASCII portrait of Geetha rendered from canvas.
- **Guestbook (6-Ring Pink Diary Binder)**
  - Firestore-backed visitor diary with handwritten notes, scrapbook stickers, optional doodle sketches, realistic page flipping, and verified-owner deletion.
- **Gigi AI Assistant**
  - All-pink floating Gigi mascot opening a responsive chat popup backed by a **server-side Gemini API proxy** (`/api/chat`) with SSE streaming, rate limiting, input validation, caching, and honest error states.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons, Lottie (`lottie-web`)
- **3D Rendering**: Three.js (`OrbitControls`, `RoomEnvironment`, `RectAreaLightUniformsLib`, procedural PBR textures & cloth/IK systems)
- **Backend**: Express 4 (`server.ts`), `dotenv`, `@google/genai` (server-side Gemini proxy with SSE streaming)
- **Database & Auth**: Firebase Firestore & Firebase Authentication (Google sign-in for guestbook owner management)
- **Testing & Quality**: Node built-in test runner (`node:test`) with `tsx`, TypeScript (`tsc --noEmit`), ESLint (`@firebase/eslint-plugin-security-rules`)

---

## Project Architecture

This is a **full-stack Vite + React SPA + Express 4 application** (not Next.js):

```text
.
├── server.ts                    # Express server: /api/health, /api/chat (SSE Gemini proxy), Vite dev middleware / dist static serving
├── vite.config.ts               # Vite 8 + React + Tailwind v4 + src/assets copy plugin
├── index.html                   # SPA HTML entry point
├── package.json                 # Scripts and dependencies
├── .env.example                 # Environment variable template (no secrets)
├── firebase-applet-config.json  # Public Firebase Web SDK client config
├── firebase-blueprint.json      # Firestore schema blueprint
├── firestore.rules              # Firestore security rules (validated by ESLint)
├── eslint.config.mjs            # Security-rules ESLint config
├── src/
│   ├── App.tsx                  # View router (ROOM, LAPTOP_IMAGE_DESKTOP, PORTFOLIO_OPEN, KEYBOARD_OPEN, ASCII_OPEN, GUESTBOOK_OPEN, GUESTBOOK_ADMIN)
│   ├── components/
│   │   ├── room/                # Three.js room scene, Geetha rig, cat, window library, drawers, vision board, music corner, Easter eggs
│   │   ├── portfolio/           # 11-section portfolio view, social icons, Lottie wrapper, scroll reveals
│   │   ├── projects/            # Dedicated project case-study views
│   │   ├── certificates/        # 3D perspective certificate carousel (photo-ready placeholders)
│   │   ├── interactions/        # Laptop portal, 3D social keyboard, ASCII portrait
│   │   ├── guestbook/           # 6-ring diary binder, doodle canvas, stickers, admin moderation view
│   │   ├── mascot/              # All-pink Gigi AI mascot & streaming chat popup
│   │   └── common/              # Error boundary
│   ├── config/                  # Resume PDF configuration
│   ├── data/                    # Portfolio facts, projects, skills, certificates, social links, Gigi AI system context
│   ├── lib/                     # Firebase client initialization & admin helpers
│   ├── services/                # Firestore guestbook data access
│   ├── theme/                   # Palette tokens
│   └── utils/                   # Pure logic modules & *.test.ts unit tests (69 tests)
└── public/
    ├── fonts/                   # Local display font (Agustina.otf)
    ├── img/                     # Hero illustration & fallback portrait
    ├── lottie/                  # Lottie animations
    ├── projects/                # Schematic project preview cards
    ├── certificates/            # Placeholder SVGs (UI currently renders photo-ready placeholder frames)
    ├── resume/                  # K_Geetha_Reddy_Resume.pdf
    └── assets/aistudio/         # Active room textures, window vistas, cat meow MP3s, and portrait assets
```

---

## Prerequisites

- **Node.js ≥ 22.18** (recommended so `npm start` runs `node server.ts` directly via Node's native TypeScript type-stripping).
  - On Node 20.x, start the production server with `NODE_ENV=production npx tsx server.ts` instead.
- A **Gemini API key** (for Gigi AI chat responses).
- A **Firebase project** with Firestore and Google Authentication enabled (if using a separate project for the Guestbook).

---

## Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file
cp .env.example .env
# Then add your GEMINI_API_KEY in .env

# 3. Start the full-stack dev server (Express + Vite middleware on http://localhost:3000)
npm run dev
```

### Verification Commands

```bash
# TypeScript type check
npm run lint

# Run all 69 unit tests
npx tsx --test src/utils/*.test.ts src/config/*.test.ts

# Lint Firestore security rules
npx eslint firestore.rules

# Production build (outputs static SPA to dist/)
npm run build

# Start production server serving dist/ and /api/*
NODE_ENV=production npm start
```

---

## Environment Variables

Copy `.env.example` to `.env` and set values in your hosting provider's secret manager (never commit `.env`):

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For Gigi AI | Server only | Google Gemini API key used exclusively by `server.ts` (`/api/chat`). Never prefix with `VITE_`. |
| `PORT` | Optional | Server only | HTTP port for Express (defaults to `3000`). |
| `NODE_ENV` | Production | Server only | Set to `production` so Express serves built static files from `dist/` instead of Vite dev middleware. |
| `APP_URL` | Optional | Server only | Public URL where the app is hosted (no trailing slash). |
| `DISABLE_HMR` | Optional | Dev only | Set to `true` to disable Vite HMR/file watching in constrained environments. |

---

## Backend & Firebase Setup

### Gigi AI Backend (`server.ts`)
- `GET /api/health` — Returns `{ ok: true, aiConfigured: boolean }` (never leaks the key).
- `POST /api/chat` — Validates chat turns, enforces a 20 req/min/IP rate limit, caches repeated single-turn answers in memory, calls Gemini via `@google/genai` server-side, and streams responses over SSE (`text/event-stream`) with automatic model fallback and honest error codes (`MISSING_API_KEY`, `QUOTA_EXCEEDED`, `PROVIDER_AUTH_ERROR`, `SERVICE_UNAVAILABLE`).

### Firebase Guestbook
- Public Firebase Web SDK configuration lives in `firebase-applet-config.json`. Note that Firebase web API keys are **public client identifiers**, not private server secrets; access control is enforced by `firestore.rules`.
- To connect your own Firebase project:
  1. Create a Firestore database and enable Google sign-in under Firebase Authentication.
  2. Update `firebase-applet-config.json` with your project's web config.
  3. Update `GUESTBOOK_ADMIN_EMAIL` in `src/lib/firebase.ts` and `isBootstrappedAdmin()` in `firestore.rules` with your verified owner Google email.
  4. Deploy rules: `firebase deploy --only firestore:rules`.
  5. Add your production domain to **Firebase Console → Authentication → Settings → Authorized domains** and restrict your Firebase Web API key's HTTP referrers in Google Cloud Console.

---

## Deployment Instructions

Because this project uses a **long-running Express 4 server (`server.ts`) with SSE streaming** (`/api/chat`) alongside a built Vite SPA (`dist/`), choose one of these two architectures:

### Option A — Single Full-Stack Host (Recommended)
Deploy to a Node/container platform that supports persistent HTTP/SSE responses — e.g., **Google Cloud Run**, **Render**, **Railway**, or **Fly.io**:
- **Build command**: `npm run build`
- **Start command**: `NODE_ENV=production npm start` (on Node ≥ 22.18; use `NODE_ENV=production npx tsx server.ts` on Node 20)
- **Environment variables**: `NODE_ENV=production`, `GEMINI_API_KEY=<your-secret>`, `APP_URL=<your-public-url>`
- Express automatically serves `dist/`, handles `/api/health` and `/api/chat`, returns JSON 404 for unknown `/api/*` paths, and falls back to `dist/index.html` for SPA routes.

### Option B — Split Frontend + Backend (If Using Vercel)
Vercel's static CDN works great for `dist/`, while a plain Express server (`server.ts`) with SSE streaming is **not** a drop-in fit for Vercel static hosting alone:
1. Deploy the Express server (`server.ts`) to Cloud Run / Render / Railway with `GEMINI_API_KEY` configured.
2. Deploy `dist/` to Vercel as a Vite SPA (output directory `dist`, SPA rewrite `/*` → `/index.html`), and proxy/rewrite `/api/*` to your Express backend URL. (Alternatively, port `/api/chat` and `/api/health` into Vercel Serverless Functions before deploying backend routes on Vercel.)

---

## Assets & Placeholders Notes

- **Certificates**: The 12-item 3D Certificates carousel and TFI AI internship slot intentionally render **photo-ready placeholder frames**. Drop real certificate photos in later and wire them in `src/components/certificates/CertificateCarousel3D.tsx` and `src/components/portfolio/PortfolioView.tsx`.
- **Resume PDF**: Served from `public/resume/K_Geetha_Reddy_Resume.pdf` (configured in `src/config/resume.ts`). Replace this file whenever you have a newer resume version.
- **Unreferenced AI Studio artifacts**: Unused legacy reference files inside `public/assets/aistudio/` (old Next.js components, duplicate Lottie JSONs, duplicate resume PDF, unused screenshots/WhatsApp images, and removed passport photo) are excluded via `.gitignore` so the repository stays clean while preserving all 17 actively used runtime assets.
- **Contact portrait**: The Contact footer uses `/img/icons/common/im.jpeg`.
- **Project links & screenshots**: Add real GitHub repository URLs, live demo links, screenshots, and architecture diagrams in `src/data/projects.ts` when ready.

---

## License & Credits

Personal portfolio project built for **K. Geetha Reddy**. All personal photographs, resume PDF, and original project details belong to the author. Fonts served via Google Fonts (`Plus Jakarta Sans`, `Cormorant Garamond`, `Caveat`, `JetBrains Mono`, `Open Sans`) and local `Agustina.otf`.
