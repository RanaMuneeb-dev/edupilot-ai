# EduPilot AI

> **Turn your study materials into a personalized path to exam readiness.**

![EduPilot AI Preview](assets/edupilot-devpost-thumbnail.jpg)

EduPilot AI is a full-stack **MERN + TypeScript** adaptive learning and exam-readiness platform. Students upload course materials (`.pdf`, `.pptx`, `.docx`, `.txt`, `.md`), study with a **document-grounded AI Tutor** that cites exact source pages, practice with **AI-generated & saved quizzes**, track per-topic mastery in real time, and follow personalized revision workflows across **spaced flashcards**, a **study planner**, and **learning analytics**.

---

## Key Features

- **Multi-Format Document Library (`/documents`)**: Upload and parse `.pdf` (`pdf-parse`), `.pptx` slides (`jszip`), `.docx` (`mammoth`), `.txt`, and `.md` files with page/slide preservation, overlapping chunking (`800` chars / `120` overlap), and automatic topic extraction.
- **Page-Cited AI Tutor (`/ai-tutor`)**: Retrieval-augmented chat powered by **Groq**, **Gemini**, **OpenAI**, or any OpenAI-compatible endpoint. Every response validates cited page numbers against retrieved document chunks and badges grounding status (`Document-grounded`, `Document + background`, etc.).
- **Smart Quizzes & Adaptive Mastery Engine (`/quizzes`, `/learning-path`)**: Generate MCQs and short-answer quizzes by document, subject, topic, and difficulty with optional timers, instant grading, mistake explanations, and dynamic weak-topic prioritization.
- **Spaced-Repetition Flashcards (`/flashcards`)**: AI-generated or custom flashcard decks with `Know it` / `Review again` intervals.
- **Study Planner & Analytics (`/study-planner`, `/analytics`)**: Scheduled study tasks, `7d / 30d / 90d / all` progress charts, and real-time notifications.
- **Modern UX & Security**: JWT authentication, per-user MongoDB Atlas data isolation, custom SVG brand identity & favicon, Light/Dark theme toggle across all pages, and route-level lazy code splitting.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, TanStack React Query, Axios, React Hook Form + Zod, Recharts, Lucide React, Framer Motion
- **Backend**: Node.js, Express, TypeScript, MongoDB Atlas / Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Multer, `pdf-parse`, `mammoth`, `jszip`, Zod, Helmet, CORS, `express-rate-limit`
- **AI Layer**: Provider-agnostic completion & optional embedding layer supporting **Groq**, **Google Gemini / Vertex Express**, **OpenAI**, and **local OpenAI-compatible** servers

---

## Project Structure

```text
FirstAIApp/
├── assets/
│   ├── edupilot-devpost-thumbnail.jpg
│   └── gallery/                 # 3:2 app showcase screenshots
├── backend/
│   ├── docs/atlas-vector-search-index.json
│   ├── src/
│   │   ├── config/              # Env config & MongoDB Atlas connection (with SRV DNS fallback)
│   │   ├── controllers/         # Auth, Documents, AI Tutor, Quizzes, Learning, Flashcards, Tasks, Analytics, Profile
│   │   ├── middleware/          # JWT auth, Multer upload, rate limiting, error handler
│   │   ├── models/              # Mongoose schemas with userId isolation indexes
│   │   ├── routes/              # REST endpoints under /api/*
│   │   ├── services/
│   │   │   ├── ai/              # Provider-agnostic AI completions, embeddings & lexical/vector RAG
│   │   │   ├── documents/       # Multi-format parser (PDF, PPTX, DOCX, TXT, MD) & chunker
│   │   │   ├── learning/        # Adaptive mastery & recommendation engine
│   │   │   └── quizzes/         # Validated quiz generation & grading
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/                   # 7 integration & E2E security test suites (23 tests)
│   ├── .env.example
│   └── Dockerfile
├── frontend/
│   ├── public/favicon.svg       # Custom EduPilot AI vector icon
│   ├── src/
│   │   ├── components/          # Logo, ThemeToggle, AiStatusBanner, Layout Shell, UI primitives
│   │   ├── context/             # AuthContext
│   │   ├── pages/               # Landing, Auth, Dashboard, AI Tutor, Documents, Quizzes, Learning Path, Flashcards, Planner, Analytics, Settings
│   │   ├── services/            # Axios client
│   │   ├── styles/              # Tailwind CSS v4 Light & Dark design tokens
│   │   └── types/
│   ├── netlify.toml
│   ├── vercel.json
│   └── .env.example
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## Local Setup Instructions

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Configure `backend/.env` (never commit `.env` to Git):
- **Database**: Set `MONGODB_URI` to your MongoDB Atlas or local MongoDB URI. For quick local testing without MongoDB installed, set `USE_MEMORY_DB=true` (`NODE_ENV=development` only).
- **Security**: Set a strong random `JWT_SECRET` (at least 32 characters).
- **AI Provider** (choose one):
  - **Groq (Fast & Free tier)**:
    ```env
    AI_PROVIDER=custom
    AI_API_KEY=<your_groq_api_key>
    AI_MODEL=qwen/qwen3.8-27b
    AI_BASE_URL=https://api.groq.com/openai/v1
    ```
  - **Google Gemini**:
    ```env
    AI_PROVIDER=gemini
    AI_API_KEY=<your_gemini_api_key>
    AI_MODEL=gemini-2.5-flash
    ```
  - **OpenAI**:
    ```env
    AI_PROVIDER=openai
    AI_API_KEY=<your_openai_api_key>
    AI_MODEL=gpt-4o-mini
    ```
- **Embeddings (Optional)**: Leave `EMBEDDING_API_KEY` empty to use the built-in BM25/TF-IDF lexical search automatically (`EMBEDDING_PROVIDER=custom`).

Start the backend:
```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev -- --port 5176
```

Open `http://localhost:5176` in your browser.

### 3. Build & Automated Tests

```bash
# Backend build + 23 tests across 7 suites
cd backend
npm run build
npm test

# Frontend typecheck + production bundle
cd ../frontend
npm run typecheck
npm run build
```

---

## Learning Engine Heuristics (Transparency Note)

### Topic Mastery Calculation
EduPilot AI updates per-topic mastery (`0–100`) after each quiz submission:

```text
New Mastery = 0.7 * Recent Accuracy + 0.3 * Previous Mastery
```

First-attempt topics initialize directly to `Recent Accuracy`. Topics are grouped into:
- `< 40`: **Foundation**
- `40–69`: **Guided Practice**
- `70–84`: **Intermediate**
- `85+`: **Strong / Revision** (if a previously strong topic dips, a revision alert is triggered)

### Flashcard Spaced Revision Scheduling
- **Review Again**: Resets repetition streak (`repetitions = 0`), reduces ease factor slightly (min `1.3`), and schedules the next review in 12 hours.
- **Know It**: Advances repetitions (`1 -> 1 day`, `2 -> 3 days`, `3+ -> intervalDays * easeFactor`, capped at 60 days).

---

## Vector Search & Fallback Strategy

Document chunks are stored in MongoDB (`documentchunks`):
- **Default Lexical Mode (No Embedding Key Required)**: Uses BM25/TF-IDF term-frequency + exact phrase scoring across extracted page chunks.
- **Optional Vector Mode**: If `EMBEDDING_API_KEY` (Gemini or OpenAI) is configured, cosine similarity is blended with lexical scoring (`0.75 * vector + 0.25 * lexical`). For large-scale Atlas Vector Search, see `backend/docs/atlas-vector-search-index.json`.

---

## Deployment Notes

- **Backend**: Configured for Render (`render.yaml`) or Docker (`backend/Dockerfile`). Set `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` in your hosting provider's secret environment variables.
- **Frontend**: Configured for Vercel (`frontend/vercel.json`) and Netlify (`frontend/netlify.toml`) with `VITE_API_URL` pointing to your deployed backend `/api`.

---

## Author Contribution, AI-Assisted Development & Credits

- **Author Contribution ([RanaMuneeb-dev](https://github.com/RanaMuneeb-dev))**: I led the entire **EduPilot AI** project from ideation to production deployment — defining the adaptive learning workflow, system architecture, data models, REST API structure, RAG citation-grounding rules, and adaptive mastery heuristic (`0.7 × Recent + 0.3 × Previous`). I directed and integrated the React + TypeScript frontend and Express + MongoDB Atlas backend, engineered multi-format document support (`.pdf`, `.pptx`, `.docx`, `.txt`, `.md`), provisioned and debugged MongoDB Atlas SRV connectivity, integrated Groq Cloud (`qwen/qwen3.8-27b`) inference, configured Render backend and Netlify frontend deployments, verified automated tests and live user flows, and created the final hackathon demo materials.
- **AI-Assisted Development Disclosure:** AI coding assistants were used as productivity tools for boilerplate scaffolding, repetitive refactoring, test-case drafting, and media-script formatting — with all architecture decisions, integrations, debugging, and final code reviewed, tested, and verified by me.
- **External Libraries, APIs & Resources Credited:**
  - **Runtime & Frameworks**: React 19, Vite, Tailwind CSS v4, Express, Mongoose, MongoDB Atlas, Zod, TanStack React Query, Recharts, Framer Motion, Lucide Icons
  - **Document Parsing**: `pdf-parse`, `mammoth`, `jszip`
  - **AI Inference**: Groq Cloud (`qwen/qwen3.8-27b`) via OpenAI-compatible REST API
  - **Media / Submission Tooling**: `edge-tts` and `ffmpeg` (`imageio-ffmpeg`) for demo narration and subtitles
