# CFA Progress Tracker (DB + AI)

A full-stack CFA study tracker focused on **Level I execution**:

- Official LOS seeding extracted from your local CFA module PDFs
- Kanban LOS workflow (Backlog -> In Progress -> Revision -> Mastered)
- Postgres-backed auth and persistence
- Module reader + LOS extraction from split PDF modules
- Gemini-powered study packs and quizzes
- Study session logging and streak metrics

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Express + TypeScript
- Database: PostgreSQL via Prisma
- AI: Gemini (`gemini-3-flash-preview`)

## Project Structure

- `src/` frontend app
- `server/src/` API server
- `prisma/schema.prisma` DB schema
- `scripts/generate-level1-los.mjs` official LOS extractor
- `src/data/officialLevel1Los.json` generated Level I LOS seed
- `server/data/moduleCatalog.json` generated module metadata + outcomes

## Environment Setup

1. Copy `.env.example` to `.env`
2. Fill in:

- `DATABASE_URL` (use your Nexus database URL)
- `JWT_SECRET`
- `GEMINI_API_KEY`
- `VITE_API_BASE_URL` (typically `http://localhost:4000`)

## Database Setup (Nexus)

Use your cluster, but create an isolated DB for this project (recommended):

```sql
CREATE DATABASE cfa_tracker;
CREATE USER cfa_tracker_user WITH PASSWORD 'strong_password_here';
GRANT ALL PRIVILEGES ON DATABASE cfa_tracker TO cfa_tracker_user;
```

Set `DATABASE_URL` to that DB/user.

## Install + Run

```bash
npm install
npm run prisma:generate
npm run prisma:push
npm run dev:full
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`

## Key Scripts

- `npm run dev:web` -> run frontend only
- `npm run dev:api` -> run backend only
- `npm run dev:full` -> run both
- `npm run los:generate` -> regenerate LOS from local module PDFs
- `npm run prisma:push` -> sync schema to DB
- `npm run lint` -> lint checks
- `npm run build` -> build frontend and backend

## Security Note

Do not commit live credentials or API keys. Keep all secrets in `.env` only.
