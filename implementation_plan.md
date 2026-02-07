# Implementation Plan — CFA Mastery Platform v2

[Overview]
Evolve the existing CFA tracker into a full learning + tracking platform with AI-generated rich learning pages, multi-page routing, modern Tailwind UI, in-page contextual chat, spaced repetition, and study analytics.

The project already has a working Express+Prisma backend (auth, LOS CRUD, Kanban status, module catalog with 94 modules, PDF extraction, Gemini Flash study packs, study logging, quiz attempts) and a React frontend with @dnd-kit Kanban. The next phase transforms this into a comprehensive learning platform by adding: (1) AI-generated rich LOS learning pages from PDFs using gemini-3-pro-preview, (2) in-page contextual chat using gemini-flash-lite-latest, (3) React Router multi-page architecture, (4) Tailwind CSS styling with dark/light theme, (5) spaced repetition, confidence ratings, highlights, bookmarks, notes, (6) study analytics with charts, and (7) proper component decomposition.

**Existing stack**: React 19, TypeScript, Vite, @dnd-kit, Express 5, Prisma, PostgreSQL (Aurora Nexus), @google/genai, pdf-parse, bcryptjs, jsonwebtoken, zod.

**New dependencies**: tailwindcss, @tailwindcss/vite, react-router-dom, @tanstack/react-query, zustand, axios, katex, react-markdown, remark-math, rehype-katex, recharts, lucide-react.

**Three Gemini models**: `gemini-3-pro-preview` (on-demand LOS page generation from PDFs), `gemini-3-flash-preview` (quiz generation, general study assistant — already used), `gemini-flash-lite-latest` (real-time in-page contextual chat).

**Content generation strategy**: Lazy on-demand — when user opens a module, if content not yet generated, trigger Gemini Pro to process that module's PDF and generate multiple rich LOS learning pages stored as structured JSON in DB. Seed batch pre-generates Module 01 for each of the 10 L1 subjects. Each module gets a `generationStatus` field.

**DB**: `postgresql://admin_nexus:NexusMaster_2026_Secure!@multi-project-nexus.cluster-ct0skomgkrpc.ap-south-1.rds.amazonaws.com:5432/cfa_tracker`
**Gemini Key**: `AIzaSyC1qBSjW9tP6D9BOsDn1zzAmz7oiy0rCkA`
**PDFs**: `public/CFA_L1_2025_Split_Modules_Master/` — 10 folders, ~94 module PDFs.

[Types]
Extend the existing Prisma schema with new models for generated content, highlights, bookmarks, persistent notes, and chat; add frontend TypeScript types for the new features.

### New Prisma Models to Add

```prisma
model GeneratedLosPage {
  id            String   @id @default(uuid())
  moduleId      String   // references moduleCatalog entry id e.g. "V1_Quant-M01"
  losIndex      Int      // order within module
  losTitle      String   // LOS statement
  content       Json     // structured rich content (sections array)
  estimatedTime Int      @default(15) // minutes
  difficulty    String   @default("medium")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  highlights    Highlight[]
  bookmarks     Bookmark[]
  notes         UserNote[]
  chatSessions  ChatSession[]
  readingProgress ReadingProgress[]

  @@unique([moduleId, losIndex])
  @@index([moduleId])
}

model ModuleGeneration {
  id            String   @id // same as moduleCatalog id e.g. "V1_Quant-M01"
  status        String   @default("not_generated") // not_generated | generating | generated | failed
  pageCount     Int      @default(0)
  errorMessage  String?
  generatedAt   DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model ReadingProgress {
  id            String   @id @default(uuid())
  userId        String
  losPageId     String
  scrollPercent Float    @default(0) // 0.0 to 1.0
  confidence    Int      @default(0) // 0-5
  timeSpent     Int      @default(0) // seconds on page
  lastReadAt    DateTime?
  // Spaced repetition fields
  nextReviewAt  DateTime?
  interval      Int      @default(1) // days
  easeFactor    Float    @default(2.5)
  repetitions   Int      @default(0)

  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  losPage       GeneratedLosPage @relation(fields: [losPageId], references: [id], onDelete: Cascade)

  @@unique([userId, losPageId])
  @@index([userId, nextReviewAt])
}

model Highlight {
  id          String   @id @default(uuid())
  userId      String
  losPageId   String
  sectionId   String   // which content section
  startOffset Int
  endOffset   Int
  color       String   @default("#FFEB3B")
  text        String
  annotation  String?
  createdAt   DateTime @default(now())

  user    User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  losPage GeneratedLosPage @relation(fields: [losPageId], references: [id], onDelete: Cascade)

  @@index([userId, losPageId])
}

model Bookmark {
  id        String   @id @default(uuid())
  userId    String
  losPageId String
  label     String?
  createdAt DateTime @default(now())

  user    User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  losPage GeneratedLosPage @relation(fields: [losPageId], references: [id], onDelete: Cascade)

  @@unique([userId, losPageId])
}

model UserNote {
  id        String   @id @default(uuid())
  userId    String
  losPageId String
  content   String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user    User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  losPage GeneratedLosPage @relation(fields: [losPageId], references: [id], onDelete: Cascade)

  @@index([userId, losPageId])
}

model ChatSession {
  id        String   @id @default(uuid())
  userId    String
  losPageId String?  // null for general assistant chat
  title     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  losPage  GeneratedLosPage? @relation(fields: [losPageId], references: [id], onDelete: SetNull)
  messages ChatMessage[]
}

model ChatMessage {
  id        String   @id @default(uuid())
  sessionId String
  role      String   // "user" | "assistant"
  content   String
  createdAt DateTime @default(now())

  session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}
```

User model needs new relations added:
```prisma
// Add to existing User model:
  highlights      Highlight[]
  bookmarks       Bookmark[]
  userNotes       UserNote[]
  chatSessions    ChatSession[]
  readingProgress ReadingProgress[]
```

### Frontend Types (src/types/index.ts — new file)

```typescript
// LOS Page content structure (generated by Gemini Pro)
export interface LosPageContent {
  sections: ContentSection[];
  keyTakeaways: string[];
  crossReferences: { losIndex: number; title: string; relationship: string }[];
}

export interface ContentSection {
  id: string;
  type: 'explanation' | 'formula' | 'key_concept' | 'example' | 'practice_problem' | 'mnemonic' | 'summary' | 'comparison_table';
  title: string;
  content: string; // markdown
  metadata?: Record<string, unknown>;
}

// For formula sections: metadata.latex, metadata.variables [{symbol, description}]
// For example sections: metadata.steps [{step, description, calculation?}], metadata.answer
// For practice_problem sections: metadata.question, metadata.options [{id, text}], metadata.correctAnswer, metadata.explanation
// For comparison_table: metadata.headers string[], metadata.rows string[][]

export interface GeneratedLosPage {
  id: string;
  moduleId: string;
  losIndex: number;
  losTitle: string;
  content: LosPageContent;
  estimatedTime: number;
  difficulty: string;
}

export interface ModuleGenerationStatus {
  id: string;
  status: 'not_generated' | 'generating' | 'generated' | 'failed';
  pageCount: number;
  errorMessage?: string;
}

export interface ReadingProgressData {
  losPageId: string;
  scrollPercent: number;
  confidence: number;
  timeSpent: number;
  nextReviewAt?: string;
}

export interface HighlightData {
  id: string;
  losPageId: string;
  sectionId: string;
  startOffset: number;
  endOffset: number;
  color: string;
  text: string;
  annotation?: string;
}

export interface BookmarkData {
  id: string;
  losPageId: string;
  label?: string;
}

export interface NoteData {
  id: string;
  losPageId: string;
  content: string;
  createdAt: string;
}

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ChatSessionData {
  id: string;
  losPageId?: string;
  title?: string;
  messages: ChatMessageData[];
}

export interface SpacedRepetitionItem {
  losPageId: string;
  losTitle: string;
  moduleId: string;
  moduleName: string;
  nextReviewAt: string;
  confidence: number;
}

export interface AnalyticsData {
  studyTimeBySubject: { subject: string; minutes: number; color: string }[];
  dailyStudyTime: { date: string; minutes: number }[];
  quizScoresBySubject: { subject: string; avgScore: number }[];
  masteryOverTime: { date: string; mastered: number; total: number }[];
}
```

[Files]
Restructure into multi-page architecture, add backend services for content generation and chat, and create reusable learning components.

### New Files to Create

**Backend — New route files (server/src/routes/):**
- `server/src/routes/content.routes.ts` — POST /api/content/generate/:moduleId, GET /api/content/status/:moduleId, GET /api/content/pages/:moduleId, GET /api/content/page/:pageId, POST /api/content/seed-batch
- `server/src/routes/chat.routes.ts` — POST /api/chat/contextual, POST /api/chat/general, POST /api/chat/:sessionId/message, GET /api/chat/sessions, GET /api/chat/:sessionId
- `server/src/routes/annotations.routes.ts` — CRUD for highlights, bookmarks, notes per LOS page
- `server/src/routes/reading.routes.ts` — PUT /api/reading/:losPageId (update scroll/confidence/time), GET /api/reading/due-reviews, POST /api/reading/:losPageId/review
- `server/src/routes/analytics.routes.ts` — GET /api/analytics (study time charts, quiz scores, mastery trends)

**Backend — New services (server/src/services/):**
- `server/src/services/contentGenerator.ts` — generateModuleContent(), extractPdfText(), buildContentPrompt(), parseGeminiResponse(), seedInitialContent()
- `server/src/services/chatService.ts` — sendContextualMessage() (Gemini Lite with page context), sendGeneralMessage() (Gemini Flash)
- `server/src/services/spacedRepetition.ts` — SM-2 algorithm: calculateNextReview(), getDueReviews(), updateAfterReview()
- `server/src/services/analyticsService.ts` — getStudyAnalytics(), getWeeklyChart(), getSubjectBreakdown()

**Backend — Prompt templates:**
- `server/src/prompts.ts` — CONTENT_GENERATION_PROMPT (detailed instructions for Gemini Pro to generate rich LOS pages with all section types), CONTEXTUAL_CHAT_SYSTEM_PROMPT, GENERAL_CHAT_SYSTEM_PROMPT

**Frontend — Configuration & State:**
- `src/types/index.ts` — All new TypeScript interfaces
- `src/config/api.ts` — Axios instance with JWT interceptor, base URL
- `src/config/constants.ts` — KANBAN_COLUMNS, SUBJECT_COLORS (mapped to each of 10 subjects), EXAM_DATES
- `src/stores/authStore.ts` — Zustand: user, token, login(), logout()
- `src/stores/themeStore.ts` — Zustand: theme (light/dark), toggleTheme(), persisted to localStorage
- `src/stores/studySessionStore.ts` — Zustand: active timer, startSession(), endSession()

**Frontend — Hooks:**
- `src/hooks/useAuth.ts` — React Query mutations for login/register, query for /me
- `src/hooks/useCurriculum.ts` — useModules(), useModuleDetail(), useLosPages(), useGenerateContent()
- `src/hooks/useProgress.ts` — useLosItems(), useUpdateLos(), useStats(), useKanbanData()
- `src/hooks/useQuiz.ts` — useGenerateStudyPack(), useSubmitQuiz()
- `src/hooks/useChat.ts` — useSendMessage(), useChatSessions()
- `src/hooks/useReadingProgress.ts` — useUpdateReading(), useDueReviews()
- `src/hooks/useAnnotations.ts` — useHighlights(), useBookmarks(), useNotes()
- `src/hooks/useScrollProgress.ts` — Scroll position tracking, returns 0-1
- `src/hooks/useStudyTimer.ts` — Timer with start/stop/elapsed

**Frontend — Layout Components:**
- `src/components/layout/AppLayout.tsx` — Sidebar + Header + main content Outlet
- `src/components/layout/Sidebar.tsx` — Collapsible nav: Dashboard, Kanban, Subjects/Modules, Quizzes, Analytics, AI Assistant, Bookmarks, Notes, Settings
- `src/components/layout/Header.tsx` — Search bar, study timer, theme toggle, user menu
- `src/components/layout/ProtectedRoute.tsx` — Auth guard wrapper

**Frontend — Pages:**
- `src/pages/LoginPage.tsx` — Login form (extract from current App.tsx)
- `src/pages/RegisterPage.tsx` — Registration form
- `src/pages/DashboardPage.tsx` — Stats grid, progress bars, streak, exam countdown, recent activity, due reviews, weekly chart
- `src/pages/KanbanPage.tsx` — Kanban board (extract from current App.tsx)
- `src/pages/SubjectsPage.tsx` — Grid of 10 subjects with progress, exam weight
- `src/pages/ModulePage.tsx` — Module detail: LOS page list, generation status/trigger, PDF link
- `src/pages/LosLearningPage.tsx` — THE CORE PAGE: rich rendered content, reading progress bar, confidence rating, chat panel, notes, highlights, bookmark
- `src/pages/QuizPage.tsx` — Quiz taking interface (extract + enhance from current App.tsx)
- `src/pages/AnalyticsPage.tsx` — Recharts: time per subject, daily study, quiz scores, mastery trends
- `src/pages/BookmarksPage.tsx` — All bookmarked pages
- `src/pages/NotesPage.tsx` — All notes
- `src/pages/AssistantPage.tsx` — Full-page general AI chat with Gemini Flash
- `src/pages/SettingsPage.tsx` — Profile, exam date, theme

**Frontend — Dashboard Components:**
- `src/components/dashboard/ProgressOverview.tsx` — Circular progress (SVG)
- `src/components/dashboard/SubjectProgressGrid.tsx` — Cards per subject
- `src/components/dashboard/StudyStreakWidget.tsx` — Streak count
- `src/components/dashboard/ExamCountdown.tsx` — Days remaining
- `src/components/dashboard/WeeklyChart.tsx` — Recharts bar chart
- `src/components/dashboard/DueReviewsWidget.tsx` — Spaced repetition due items

**Frontend — Kanban Components:**
- `src/components/kanban/KanbanBoard.tsx` — DndContext, 4 columns
- `src/components/kanban/KanbanColumn.tsx` — Droppable column
- `src/components/kanban/KanbanCard.tsx` — Draggable card
- `src/components/kanban/KanbanFilters.tsx` — Filter dropdowns

**Frontend — Learning Page Components (the core):**
- `src/components/learning/ContentRenderer.tsx` — Maps sections to block components
- `src/components/learning/ExplanationBlock.tsx` — Markdown rendering via react-markdown
- `src/components/learning/FormulaBlock.tsx` — KaTeX formula with variable legend
- `src/components/learning/KeyConceptCard.tsx` — Highlighted callout box
- `src/components/learning/InteractiveExample.tsx` — Expandable step-by-step
- `src/components/learning/PracticeProblem.tsx` — Question + options + reveal answer
- `src/components/learning/MnemonicBlock.tsx` — Memory aid card
- `src/components/learning/ComparisonTable.tsx` — Styled table
- `src/components/learning/SummaryBlock.tsx` — Key takeaways
- `src/components/learning/ReadingProgressBar.tsx` — Fixed top scroll bar
- `src/components/learning/ConfidenceRating.tsx` — 5-star rating
- `src/components/learning/PageNotes.tsx` — Notes panel
- `src/components/learning/BookmarkButton.tsx` — Toggle bookmark
- `src/components/learning/GeneratingOverlay.tsx` — Loading state while Gemini generates

**Frontend — Chat Components:**
- `src/components/chat/ChatPanel.tsx` — Sliding panel with message list + input
- `src/components/chat/ChatMessage.tsx` — Message bubble with markdown
- `src/components/chat/ChatInput.tsx` — Text input with send

**Frontend — Common Components:**
- `src/components/common/LoadingSpinner.tsx`
- `src/components/common/EmptyState.tsx`
- `src/components/common/SearchBar.tsx`
- `src/components/common/Modal.tsx`
- `src/components/common/Toast.tsx`
- `src/components/common/ProgressBar.tsx`
- `src/components/common/Badge.tsx`
- `src/components/common/Card.tsx`

**Frontend — Study Components:**
- `src/components/study/StudyTimer.tsx` — Floating timer
- `src/components/study/SessionSummary.tsx` — Post-session modal

### Existing Files to Modify

- `package.json` — Add new frontend deps: tailwindcss, @tailwindcss/vite, react-router-dom, @tanstack/react-query, zustand, axios, katex, @types/katex, react-markdown, remark-math, rehype-katex, recharts, lucide-react
- `vite.config.ts` — Add @tailwindcss/vite plugin, path alias (@/ → src/)
- `tsconfig.app.json` — Add path alias: "@/*": ["./src/*"]
- `index.html` — Update title to "CFA Mastery Platform", add KaTeX CSS link
- `src/main.tsx` — Wrap App in BrowserRouter, QueryClientProvider
- `src/App.tsx` — Replace monolithic component with React Router route definitions
- `src/App.css` — Delete contents (replaced by Tailwind)
- `src/index.css` — Replace with Tailwind directives (@import "tailwindcss") and custom theme variables
- `prisma/schema.prisma` — Add all new models (GeneratedLosPage, ModuleGeneration, ReadingProgress, Highlight, Bookmark, UserNote, ChatSession, ChatMessage) and new User relations
- `server/src/index.ts` — Extract route handlers into separate route files, import and mount new routers
- `server/src/config.ts` — Add GEMINI_PRO_MODEL and GEMINI_LITE_MODEL env vars
- `server/src/gemini.ts` — Add two more model instances (geminiPro, geminiLite), keep existing flash as default

### Files to Delete
- `src/assets/react.svg` — Not needed

[Functions]
New backend service functions and frontend hooks to add.

### Backend Services

**`server/src/services/contentGenerator.ts`**
- `generateModuleContent(moduleId: string): Promise<void>` — Main: set status=generating, read PDF via catalog, extract text, send to Gemini Pro with structured prompt, parse JSON response into GeneratedLosPage records, save to DB, set status=generated. On error set status=failed with errorMessage.
- `buildContentPrompt(pdfText: string, moduleName: string, subjectName: string, outcomes: string[]): string` — Returns detailed prompt instructing Gemini Pro to output JSON array of LOS pages, each with sections array containing all component types (explanation, formula with LaTeX, key_concept, example with steps, practice_problem with options/answer, mnemonic, comparison_table, summary). Include keyTakeaways and crossReferences.
- `parseGeminiResponse(responseText: string): LosPageContent[]` — Extract JSON from response (handle markdown code fences), validate structure, return array.
- `seedInitialContent(): Promise<void>` — For each of 10 subjects, generate Module 01 content.

**`server/src/services/chatService.ts`**
- `sendContextualMessage(sessionId: string, userMessage: string, pageContent: LosPageContent): Promise<string>` — Uses geminiLite with system prompt including page content as context, maintains conversation history from DB.
- `sendGeneralMessage(sessionId: string, userMessage: string): Promise<string>` — Uses geminiFlash with CFA study assistant system prompt.

**`server/src/services/spacedRepetition.ts`**
- `calculateNextReview(quality: number, currentInterval: number, easeFactor: number, repetitions: number): {interval: number, easeFactor: number, repetitions: number}` — SM-2 algorithm implementation.
- `getDueReviews(userId: string): Promise<SpacedRepetitionItem[]>` — Query ReadingProgress where nextReviewAt <= now.
- `updateAfterReview(userId: string, losPageId: string, quality: number): Promise<void>` — Apply SM-2, update ReadingProgress.

**`server/src/services/analyticsService.ts`**
- `getStudyAnalytics(userId: string): Promise<AnalyticsData>` — Aggregate study logs by subject, daily, quiz scores, mastery over time.

### Backend Route Handlers

**`server/src/routes/content.routes.ts`**
- `POST /api/content/generate/:moduleId` — Trigger content generation for a module (returns immediately, generation is async)
- `GET /api/content/status/:moduleId` — Poll generation status
- `GET /api/content/pages/:moduleId` — Get all generated LOS pages for a module
- `GET /api/content/page/:pageId` — Get single LOS page with full content
- `POST /api/content/seed-batch` — Trigger seed generation for Module 01 of each subject

**`server/src/routes/chat.routes.ts`**
- `POST /api/chat/contextual` — Start contextual chat: { losPageId }
- `POST /api/chat/general` — Start general chat
- `POST /api/chat/:sessionId/message` — Send message: { content }
- `GET /api/chat/sessions` — List user's chat sessions
- `GET /api/chat/:sessionId` — Get session with messages

**`server/src/routes/annotations.routes.ts`**
- CRUD for `/api/highlights`, `/api/bookmarks`, `/api/notes` — all scoped to userId + losPageId

**`server/src/routes/reading.routes.ts`**
- `PUT /api/reading/:losPageId` — Upsert: { scrollPercent, confidence, timeSpent }
- `GET /api/reading/due-reviews` — Get spaced repetition due items
- `POST /api/reading/:losPageId/review` — Submit review quality (0-5), recalculate next review

### Frontend Hooks

**`src/hooks/useCurriculum.ts`**
- `useModules()` — GET /api/modules, returns module list with generation status
- `useModulePages(moduleId)` — GET /api/content/pages/:moduleId
- `useLosPage(pageId)` — GET /api/content/page/:pageId
- `useGenerateContent(moduleId)` — POST mutation + status polling

**`src/hooks/useChat.ts`**
- `useStartContextualChat(losPageId)` — POST /api/chat/contextual
- `useSendMessage(sessionId)` — POST /api/chat/:sessionId/message mutation
- `useChatSession(sessionId)` — GET with messages

**`src/hooks/useReadingProgress.ts`**
- `useUpdateReading(losPageId)` — Debounced PUT /api/reading/:losPageId
- `useDueReviews()` — GET /api/reading/due-reviews

[Classes]
No class-based architecture — the project uses functional React components and Express route handlers with service functions. All new code follows the same pattern.

[Dependencies]
Add frontend packages for UI framework, routing, state management, charts, and math rendering.

### Frontend (add to root package.json dependencies):
- `react-router-dom` — Client-side routing
- `@tanstack/react-query` — Server state management
- `zustand` — Client state management
- `axios` — HTTP client with interceptors
- `tailwindcss` — CSS framework
- `@tailwindcss/vite` — Vite plugin for Tailwind
- `katex` — LaTeX math rendering
- `react-markdown` — Markdown rendering
- `remark-math` — Math plugin for react-markdown
- `rehype-katex` — KaTeX plugin for react-markdown
- `recharts` — Charting library
- `lucide-react` — Icons

### Frontend devDependencies:
- `@types/katex`

### Backend — no new deps needed (already has @google/genai, pdf-parse, prisma, express, etc.)

[Testing]
Manual testing approach with browser verification for each major feature.

- After each phase, run `npm run dev:full` and verify in browser
- Test auth flow (register → login → persist session)
- Test Kanban drag-and-drop with filters
- Test content generation: trigger for a module, poll status, verify pages load
- Test LOS learning page: scroll tracking, confidence rating, bookmark, notes
- Test in-page chat: contextual messages about current LOS content
- Test quiz flow: generate → answer → submit → view results
- Test analytics charts render with real data
- Test dark/light theme toggle
- Test spaced repetition: review items, verify next review date updates

[Implementation Order]
Build in phases, each delivering a working increment.

1. **Phase 1 — Foundation & Routing**: Install new deps (Tailwind, React Router, TanStack Query, Zustand, etc.). Set up Tailwind. Create AppLayout, Sidebar, Header. Set up React Router with all page shells. Extract auth into LoginPage/RegisterPage. Create Zustand stores. Create axios config. Create src/types/index.ts.

2. **Phase 2 — Dashboard & Kanban Pages**: Build DashboardPage with stat widgets (extract stats from current App.tsx). Build KanbanPage by extracting Kanban board into proper components (KanbanBoard, KanbanColumn, KanbanCard, KanbanFilters). Hook up with React Query.

3. **Phase 3 — Schema & Content Generation Backend**: Update Prisma schema with all new models. Run prisma db push. Create contentGenerator service with Gemini Pro integration. Create content routes. Create prompts.ts. Update gemini.ts with 3 model instances. Test generation for one module.

4. **Phase 4 — Subjects & Module Browser**: Build SubjectsPage (10 subjects grid). Build ModulePage with LOS page list and generation trigger button. Show generation status with polling. Link to PDF viewer.

5. **Phase 5 — LOS Learning Page (Core)**: Build ContentRenderer and all block components (ExplanationBlock, FormulaBlock, KeyConceptCard, InteractiveExample, PracticeProblem, MnemonicBlock, ComparisonTable, SummaryBlock). Build LosLearningPage with scroll tracking, ReadingProgressBar, ConfidenceRating, BookmarkButton. Wire up reading progress API.

6. **Phase 6 — Chat & AI Features**: Build ChatPanel, ChatMessage, ChatInput components. Create chat routes and chatService backend. Wire contextual chat into LosLearningPage sidebar. Build AssistantPage for general chat. Enhance existing quiz flow into QuizPage.

7. **Phase 7 — Annotations & Notes**: Build highlight, bookmark, notes CRUD routes. Add PageNotes panel to LosLearningPage. Build BookmarksPage and NotesPage. Wire annotations hooks.

8. **Phase 8 — Spaced Repetition & Analytics**: Implement SM-2 algorithm in spacedRepetition service. Build reading review routes. Add DueReviewsWidget to dashboard. Build AnalyticsPage with Recharts (study time by subject, daily study, quiz scores, mastery over time). Build analytics backend service.

9. **Phase 9 — Study Timer & Polish**: Build StudyTimer floating component. Add SessionSummary modal. Theme toggle (dark/light). Responsive layout fixes. Loading states and error boundaries. Toast notifications.

10. **Phase 10 — Seed Content & Final Integration**: Run seed batch to pre-generate Module 01 for each subject. End-to-end testing of full flow: register → dashboard → browse subjects → open module → generate content → read LOS page → chat → quiz → review → analytics.
