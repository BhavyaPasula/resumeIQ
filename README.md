# HireWise AI — Intelligent Candidate Screening & Recruitment Automation System

**Live Frontend URL:** https://ais-pre-fa2bpqzwi67mrcchzsasgd-1037896383565.asia-northeast1.run.app

HireWise AI is a full-stack candidate screening and recruitment management web application that automates initial resume triage using structured document parsing, a five-stage Google Gemini screening agent workflow, explainable weighted scoring, blind-mode bias auditing, and human-reviewed candidate comparison.

---

## Live Demo

- **Working Frontend URL (Shared App):** [https://ais-pre-fa2bpqzwi67mrcchzsasgd-1037896383565.asia-northeast1.run.app](https://ais-pre-fa2bpqzwi67mrcchzsasgd-1037896383565.asia-northeast1.run.app)

Sign in with Google to create a private recruiter workspace, manage job descriptions and rubrics, upload PDF/DOCX/TXT resumes, and run live screening evaluations.

---

## Curriculum Objectives & Features

1. **Recruitment Requirements & AI Architecture**
   - End-to-end architecture connecting resume ingestion, structured LLM extraction, a five-node evaluation state graph, Firestore persistence, and a responsive React workspace.
   - Interactive architecture overview inside the **Evaluation Lab**.

2. **Resume Parsing & Candidate Information Extraction**
   - Upload **PDF**, **DOCX**, or **TXT** resumes (up to 10 MB) or paste raw resume text directly.
   - **PDF parsing:** Multimodal reading via Google Gemini (`gemini-helium`).
   - **DOCX parsing:** Text extraction via `mammoth`, followed by structured JSON extraction via Gemini.
   - Extracts full name, contact info, location, summary, normalized skills, chronological experience, education, certifications, total years of experience, raw text excerpt, and extraction confidence score.

3. **AI-Powered Candidate Matching & Screening Agents**
   - Streams a real-time five-node evaluation pipeline via Server-Sent Events (SSE):
     1. **Analyze Job Rubric (`jd_analyzer`)** — Extracts core competencies, target seniority, and domain keywords.
     2. **Evaluate Experience & Education (`profile_evaluator`)** — Reviews career trajectory and credentials (respecting blind mode).
     3. **Match Semantic Skills (`skill_matcher`)** — Distinguishes matched, transferable, and missing skills (handling synonyms and adjacent tools).
     4. **Audit Fairness & Governance (`bias_governance_audit`)** — Checks for bias markers and non-job-relevant phrasing.
     5. **Synthesize Rubric Score (`synthesis_scorer`)** — Scores four dimensions (`skills`, `experience`, `education`, `domain`), computes the deterministic weighted overall score (0–100) from the job rubric weights, and generates an explainable rationale, strengths, gaps, and interview questions.
   - Includes a downloadable Python/LangGraph companion script (`hirewise_pipeline.py`) via `GET /api/python-reference`.

4. **Interactive Recruitment Management Application**
   - **Overview:** Hiring funnel KPIs, match score distribution chart, and ranked candidates table.
   - **Jobs & Rubrics:** Create, edit, and archive roles with custom rubric weights totaling 100% plus starter role templates.
   - **Candidates:** Searchable, filterable, sortable candidate table and slide-over inspection drawer with live agent trace, blind screening toggle, and human decision notes (`pending`, `shortlisted`, `hold`, `rejected`).
   - **Compare:** Side-by-side comparison matrix and grouped bar chart for up to four finalists across rubric dimensions and required skill coverage.

5. **Evaluation, Testing & Deployment**
   - **Repeat-Pass Consistency Test:** Runs two independent rubric evaluations (`POST /api/consistency-check`) to measure score variance and recommendation tier agreement.
   - **Human–AI Agreement Tracker:** Tracks alignment between AI recommendations and finalized recruiter decisions.
   - **Hardened Security Rules:** Tenant-isolated Firestore rules verified against the project blueprint and security spec.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React
- **Backend:** Express (`server.ts`), Multer (in-memory uploads), Mammoth (DOCX parser), Zod (request validation)
- **AI & SDK:** Google Gemini (`gemini-helium`) via the `@google/genai` Interactions API (server-side only)
- **Auth & Database:** Firebase Authentication (Google Sign-In) & Cloud Firestore
- **Companion Reference:** Python (`pdfplumber`, `python-docx`, `pydantic`, `langchain-google-genai`, `langgraph`)

---

## Project Structure

```text
├── server.ts                  # Express API server & Vite dev middleware
├── server/
│   ├── gemini.ts              # Shared server-side Gemini Interactions API client
│   └── pythonReference.ts     # Downloadable Python/LangGraph reference pipeline
├── src/
│   ├── App.tsx                # Auth gate, navigation shell, and workspace state
│   ├── types.ts               # Shared TypeScript interfaces & validation bounds
│   ├── lib/
│   │   ├── api.ts             # Typed client for extraction, SSE screening & benchmarks
│   │   ├── firebase.ts        # Firebase initialization & structured error handling
│   │   ├── repository.ts      # Scoped Firestore CRUD operations
│   │   └── templates.ts       # Starter job templates & sample resume text fixtures
│   └── components/            # SignIn, Overview, Jobs, Candidates, Compare, Lab, Modals & Drawer
├── firebase-blueprint.json    # Firestore data model intermediate representation
├── firestore.rules            # Tenant-isolated Firestore security rules
├── security_spec.md           # Data invariants & adversarial test payloads
├── eslint.config.js           # ESLint configuration including Firestore rules plugin
└── .env.example               # Required environment variable placeholders
```

---

## API Endpoints

| Method | Path | Purpose |
| ------ | ---- | ------- |
| `GET` | `/api/health` | Returns server status, active model, and whether Gemini is configured |
| `GET` | `/api/python-reference` | Downloads `hirewise_pipeline.py` (Python + LangGraph reference) |
| `POST` | `/api/extract-resume` | Parses uploaded PDF/DOCX/TXT (`multipart/form-data`) or JSON `{ text, fileName }` |
| `POST` | `/api/screen-candidate` | Runs the 5-stage Gemini screening graph and streams SSE progress events |
| `POST` | `/api/consistency-check` | Runs two independent rubric evaluations to benchmark score reliability |

---

## Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your values:
   ```bash
   cp .env.example .env
   ```
   Required variables:
   - `GEMINI_API_KEY` — Google Gemini API key (used strictly on the server)
   - `APP_URL` — Public application URL

3. **Run the development server**
   ```bash
   npm run dev
   ```
   The full-stack Express + Vite server listens on `http://localhost:3000`.

4. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Security & Governance Notes

- `GEMINI_API_KEY` is read exclusively in server-side code (`server/gemini.ts`) and never exposed to the browser bundle.
- Resume uploads are processed in memory with extension, MIME type, size (10 MB max), and PDF header validation.
- Firestore rules in `firestore.rules` enforce authenticated, email-verified ownership on `users`, `jobs`, `candidates`, and `screenings`, with parent ownership checks on writes and immutable screening audit snapshots.
- Blind mode strips candidate name, email, phone, location, institution name, and graduation year prior to evaluation. Final hiring decisions always remain with human recruiters.
