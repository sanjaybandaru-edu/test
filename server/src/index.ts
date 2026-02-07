import fs from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import cors from 'cors'
import express from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { requireAuth, signToken, type AuthenticatedRequest } from './auth'
import { getModuleById, getModuleCatalog, getModuleTextSnippet, toWebPdfPath } from './catalog'
import { env } from './config'
import { prisma } from './db'
import { generateStudyPack } from './gemini'
import { contentRouter } from './routes/content.routes'
import { chatRouter } from './routes/chat.routes'
import { annotationsRouter } from './routes/annotations.routes'
import { reviewRouter } from './routes/review.routes'
import { studyPlanRouter } from './routes/studyplan.routes'
import { mistakesRouter } from './routes/mistakes.routes'
import { goalsRouter } from './routes/goals.routes'
import { alertsRouter } from './routes/alerts.routes'
import { searchRouter } from './routes/search.routes'
import { readingRouter } from './routes/reading.routes'
import { analyticsRouter } from './routes/analytics.routes'

interface SeedLosItem {
  title: string
  level: 'Level I' | 'Level II' | 'Level III'
  topic: string
  moduleId?: string
  moduleTitle?: string
  sourcePdf?: string
  status?: 'todo' | 'in_progress' | 'review' | 'mastered'
  notes?: string
}

type DbLevel = 'LEVEL_I' | 'LEVEL_II' | 'LEVEL_III'
type DbStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'MASTERED'

let cachedSeed: SeedLosItem[] | null = null

async function loadOfficialSeed(): Promise<SeedLosItem[]> {
  if (cachedSeed) {
    return cachedSeed
  }

  const seedPath = path.resolve(process.cwd(), 'src/data/officialLevel1Los.json')
  const raw = await fs.readFile(seedPath, 'utf8')
  cachedSeed = JSON.parse(raw) as SeedLosItem[]
  return cachedSeed
}

function mapLevelToDb(level: string): DbLevel {
  if (level === 'Level II' || level === 'LEVEL_II') {
    return 'LEVEL_II'
  }

  if (level === 'Level III' || level === 'LEVEL_III') {
    return 'LEVEL_III'
  }

  return 'LEVEL_I'
}

function mapLevelToClient(level: DbLevel): 'Level I' | 'Level II' | 'Level III' {
  if (level === 'LEVEL_II') {
    return 'Level II'
  }

  if (level === 'LEVEL_III') {
    return 'Level III'
  }

  return 'Level I'
}

function mapStatusToDb(status: string): DbStatus {
  if (status === 'in_progress' || status === 'IN_PROGRESS') {
    return 'IN_PROGRESS'
  }

  if (status === 'review' || status === 'REVIEW') {
    return 'REVIEW'
  }

  if (status === 'mastered' || status === 'MASTERED') {
    return 'MASTERED'
  }

  return 'TODO'
}

function mapStatusToClient(status: DbStatus): 'todo' | 'in_progress' | 'review' | 'mastered' {
  if (status === 'IN_PROGRESS') {
    return 'in_progress'
  }

  if (status === 'REVIEW') {
    return 'review'
  }

  if (status === 'MASTERED') {
    return 'mastered'
  }

  return 'todo'
}

function toIsoDateOnly(date: Date | null): string {
  if (!date) {
    return ''
  }
  return date.toISOString().slice(0, 10)
}

function serializeLos(item: {
  id: string
  title: string
  level: DbLevel
  topic: string
  moduleId: string | null
  sourcePdf: string | null
  status: DbStatus
  targetDate: Date | null
  notes: string
  createdAt: Date
  updatedAt: Date
}) {
  return {
    id: item.id,
    title: item.title,
    level: mapLevelToClient(item.level),
    topic: item.topic,
    moduleId: item.moduleId ?? '',
    sourcePdf: item.sourcePdf ? toWebPdfPath(item.sourcePdf) : '',
    status: mapStatusToClient(item.status),
    targetDate: toIsoDateOnly(item.targetDate),
    notes: item.notes,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  }
}

const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(60),
  password: z.string().min(8).max(128),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
})

const losCreateSchema = z.object({
  level: z.enum(['Level I', 'Level II', 'Level III']).default('Level I'),
  moduleId: z.string().optional(),
  notes: z.string().default(''),
  sourcePdf: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'mastered']).default('todo'),
  targetDate: z.string().optional(),
  title: z.string().min(5),
  topic: z.string().min(2),
})

const losUpdateSchema = losCreateSchema.partial()

const quizAttemptSchema = z.object({
  losItemId: z.string().optional(),
  moduleId: z.string().optional(),
  payload: z.unknown().optional(),
  score: z.number().int().nonnegative(),
  total: z.number().int().positive(),
})

const studyLogSchema = z.object({
  minutes: z.number().int().min(1).max(600),
  moduleId: z.string().optional(),
  notes: z.string().max(500).optional(),
})

const app = express()

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or Postman)
      if (!origin) {
        callback(null, true)
        return
      }
      
      // Allow localhost on any port for development
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        callback(null, true)
        return
      }
      
      // Allow specific origins from env
      if (env.APP_ORIGIN && origin === env.APP_ORIGIN) {
        callback(null, true)
        return
      }
      
      // In development, allow all; in production, be stricter
      if (process.env.NODE_ENV !== 'production') {
        callback(null, true)
      } else {
        callback(new Error('Not allowed by CORS'))
      }
    },
    credentials: false,
  }),
)
app.use(express.json({ limit: '1mb' }))

// Mount content routes
app.use('/api/content', contentRouter)
app.use('/api/chat', chatRouter)
app.use('/api/annotations', annotationsRouter)
app.use('/api/reviews', reviewRouter)
app.use('/api/study-plan', studyPlanRouter)
app.use('/api/mistakes', mistakesRouter)
app.use('/api/goals', goalsRouter)
app.use('/api/alerts', alertsRouter)
app.use('/api/search', searchRouter)
app.use('/api/reading', readingRouter)
app.use('/api/analytics', analyticsRouter)

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'cfa-tracker-api' })
})

app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const existing = await prisma.user.findUnique({ where: { email } })

  if (existing) {
    res.status(409).json({ error: 'Email already registered' })
    return
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12)

  const user = await prisma.user.create({
    data: {
      email,
      name: parsed.data.name,
      passwordHash,
      examDate: null,
    },
  })

  const seedRows = (await loadOfficialSeed()).filter((row) => row.level === 'Level I')

  if (seedRows.length > 0) {
    await prisma.losItem.createMany({
      data: seedRows.map((row) => ({
        userId: user.id,
        title: row.title,
        level: mapLevelToDb(row.level),
        topic: row.topic,
        moduleId: row.moduleId ?? null,
        sourcePdf: row.sourcePdf?.replace(/^public\//, '') ?? null,
        status: mapStatusToDb(row.status ?? 'todo'),
        notes: row.notes ?? '',
      })),
    })
  }

  const token = signToken(user.id)

  res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      examDate: '',
    },
    seededLosCount: seedRows.length,
  })
})

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const email = parsed.data.email.toLowerCase()
  const user = await prisma.user.findUnique({ where: { email } })

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }

  const isValid = await bcrypt.compare(parsed.data.password, user.passwordHash)
  if (!isValid) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }

  res.json({
    token: signToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      examDate: toIsoDateOnly(user.examDate),
    },
  })
})

app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } })

  if (!user) {
    res.status(404).json({ error: 'User not found' })
    return
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      examDate: toIsoDateOnly(user.examDate),
    },
  })
})

app.patch('/api/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const payload = z
    .object({
      examDate: z.string().optional(),
      name: z.string().min(2).max(60).optional(),
    })
    .safeParse(req.body)

  if (!payload.success) {
    res.status(400).json({ error: 'Invalid request', issues: payload.error.issues })
    return
  }

  const user = await prisma.user.update({
    where: { id: req.userId },
    data: {
      examDate: payload.data.examDate ? new Date(`${payload.data.examDate}T00:00:00.000Z`) : undefined,
      name: payload.data.name,
    },
  })

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      examDate: toIsoDateOnly(user.examDate),
    },
  })
})

app.get('/api/los', requireAuth, async (req: AuthenticatedRequest, res) => {
  const query = z
    .object({
      level: z.enum(['Level I', 'Level II', 'Level III']).optional(),
      q: z.string().optional(),
      status: z.enum(['todo', 'in_progress', 'review', 'mastered']).optional(),
      topic: z.string().optional(),
    })
    .safeParse(req.query)

  if (!query.success) {
    res.status(400).json({ error: 'Invalid query', issues: query.error.issues })
    return
  }

  const where = {
    userId: req.userId,
    ...(query.data.level ? { level: mapLevelToDb(query.data.level) } : {}),
    ...(query.data.status ? { status: mapStatusToDb(query.data.status) } : {}),
    ...(query.data.topic && query.data.topic !== 'All' ? { topic: query.data.topic } : {}),
    ...(query.data.q
      ? {
          OR: [
            { title: { contains: query.data.q, mode: 'insensitive' as const } },
            { topic: { contains: query.data.q, mode: 'insensitive' as const } },
            { notes: { contains: query.data.q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  }

  const items = await prisma.losItem.findMany({
    where,
    orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
  })

  res.json({ items: items.map(serializeLos) })
})

app.post('/api/los', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = losCreateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const item = await prisma.losItem.create({
    data: {
      userId: req.userId!,
      title: parsed.data.title,
      level: mapLevelToDb(parsed.data.level),
      topic: parsed.data.topic,
      moduleId: parsed.data.moduleId ?? null,
      sourcePdf: parsed.data.sourcePdf?.replace(/^\//, '') ?? null,
      status: mapStatusToDb(parsed.data.status),
      targetDate: parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T00:00:00.000Z`) : null,
      notes: parsed.data.notes,
    },
  })

  res.status(201).json({ item: serializeLos(item) })
})

app.patch('/api/los/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const losId = String(req.params.id)
  const parsed = losUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const existing = await prisma.losItem.findFirst({
    where: { id: losId, userId: req.userId },
  })

  if (!existing) {
    res.status(404).json({ error: 'LOS not found' })
    return
  }

  const item = await prisma.losItem.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.level ? { level: mapLevelToDb(parsed.data.level) } : {}),
      ...(parsed.data.status ? { status: mapStatusToDb(parsed.data.status) } : {}),
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.topic !== undefined ? { topic: parsed.data.topic } : {}),
      ...(parsed.data.moduleId !== undefined ? { moduleId: parsed.data.moduleId || null } : {}),
      ...(parsed.data.sourcePdf !== undefined
        ? { sourcePdf: parsed.data.sourcePdf.replace(/^\//, '') || null }
        : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      ...(parsed.data.targetDate !== undefined
        ? {
            targetDate: parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T00:00:00.000Z`) : null,
          }
        : {}),
    },
  })

  res.json({ item: serializeLos(item) })
})

app.delete('/api/los/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const losId = String(req.params.id)
  const existing = await prisma.losItem.findFirst({
    where: { id: losId, userId: req.userId },
    select: { id: true },
  })

  if (!existing) {
    res.status(404).json({ error: 'LOS not found' })
    return
  }

  await prisma.losItem.delete({ where: { id: existing.id } })
  res.status(204).send()
})

app.get('/api/stats', requireAuth, async (req: AuthenticatedRequest, res) => {
  const [items, logs] = await Promise.all([
    prisma.losItem.findMany({ where: { userId: req.userId } }),
    prisma.studyLog.findMany({
      where: {
        userId: req.userId,
        createdAt: {
          gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ])

  const total = items.length
  const mastered = items.filter((item) => item.status === 'MASTERED').length
  const dueSoon = items.filter((item) => {
    if (!item.targetDate || item.status === 'MASTERED') {
      return false
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const target = new Date(item.targetDate)
    target.setHours(0, 0, 0, 0)

    const days = Math.ceil((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
    return days >= 0 && days <= 7
  }).length

  const daySet = new Set(
    logs.map((log) => {
      const date = new Date(log.createdAt)
      return date.toISOString().slice(0, 10)
    }),
  )

  let streak = 0
  const walker = new Date()
  walker.setHours(0, 0, 0, 0)

  while (streak < 365) {
    const dayKey = walker.toISOString().slice(0, 10)
    if (!daySet.has(dayKey)) {
      break
    }

    streak += 1
    walker.setDate(walker.getDate() - 1)
  }

  res.json({
    total,
    mastered,
    completionRate: total === 0 ? 0 : Math.round((mastered / total) * 100),
    dueSoon,
    studyStreak: streak,
  })
})

app.post('/api/study-log', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = studyLogSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const log = await prisma.studyLog.create({
    data: {
      userId: req.userId!,
      minutes: parsed.data.minutes,
      moduleId: parsed.data.moduleId,
      notes: parsed.data.notes ?? '',
    },
  })

  res.status(201).json({
    log: {
      id: log.id,
      minutes: log.minutes,
      moduleId: log.moduleId,
      notes: log.notes,
      createdAt: log.createdAt.toISOString(),
    },
  })
})

app.post('/api/quiz-attempts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = quizAttemptSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', issues: parsed.error.issues })
    return
  }

  const attempt = await prisma.quizAttempt.create({
    data: {
      userId: req.userId!,
      losItemId: parsed.data.losItemId,
      moduleId: parsed.data.moduleId,
      score: parsed.data.score,
      total: parsed.data.total,
      payload: parsed.data.payload as Prisma.InputJsonValue | undefined,
    },
  })

  res.status(201).json({
    attempt: {
      id: attempt.id,
      score: attempt.score,
      total: attempt.total,
      createdAt: attempt.createdAt.toISOString(),
    },
  })
})

app.get('/api/modules', requireAuth, async (_req, res) => {
  const modules = await getModuleCatalog()
  res.json({
    modules: modules.map((module) => ({
      id: module.id,
      subjectName: module.subjectName,
      moduleNumber: module.moduleNumber,
      moduleTitle: module.moduleTitle,
      pdfPath: toWebPdfPath(module.relativePdfPath),
      losCount: module.outcomes.length,
    })),
  })
})

app.get('/api/modules/:id', requireAuth, async (req, res) => {
  const moduleEntry = await getModuleById(String(req.params.id))
  if (!moduleEntry) {
    res.status(404).json({ error: 'Module not found' })
    return
  }

  res.json({
    module: {
      ...moduleEntry,
      pdfPath: toWebPdfPath(moduleEntry.relativePdfPath),
    },
  })
})

app.get('/api/modules/:id/content', requireAuth, async (req, res) => {
  const moduleEntry = await getModuleById(String(req.params.id))
  if (!moduleEntry) {
    res.status(404).json({ error: 'Module not found' })
    return
  }

  const snippet = await getModuleTextSnippet(moduleEntry.id)
  res.json({
    module: {
      id: moduleEntry.id,
      moduleTitle: moduleEntry.moduleTitle,
      subjectName: moduleEntry.subjectName,
      outcomes: moduleEntry.outcomes,
      contentSnippet: snippet,
      pdfPath: toWebPdfPath(moduleEntry.relativePdfPath),
    },
  })
})

app.post('/api/ai/study-pack', requireAuth, async (req, res) => {
  const payload = z
    .object({
      losTitle: z.string().optional(),
      moduleId: z.string(),
      questionCount: z.number().int().min(3).max(12).default(5),
    })
    .safeParse(req.body)

  if (!payload.success) {
    res.status(400).json({ error: 'Invalid request', issues: payload.error.issues })
    return
  }

  const moduleEntry = await getModuleById(payload.data.moduleId)
  if (!moduleEntry) {
    res.status(404).json({ error: 'Module not found' })
    return
  }

  const moduleText = await getModuleTextSnippet(moduleEntry.id, 18000)
  if (!moduleText) {
    res.status(500).json({ error: 'Could not extract module text' })
    return
  }

  try {
    const studyPack = await generateStudyPack({
      moduleTitle: moduleEntry.moduleTitle,
      moduleText,
      losTitle: payload.data.losTitle,
      questionCount: payload.data.questionCount,
    })

    res.json({
      module: {
        id: moduleEntry.id,
        moduleTitle: moduleEntry.moduleTitle,
        subjectName: moduleEntry.subjectName,
        pdfPath: toWebPdfPath(moduleEntry.relativePdfPath),
      },
      studyPack,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI generation failed'
    res.status(500).json({ error: message })
  }
})

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next
  const message = error instanceof Error ? error.message : 'Unexpected server error'
  res.status(500).json({ error: message })
})

const server = app.listen(env.PORT, () => {
  console.log(`CFA tracker API running at http://localhost:${env.PORT}`)
})

async function shutdown(signal: string) {
  console.log(`Received ${signal}. Closing server...`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
