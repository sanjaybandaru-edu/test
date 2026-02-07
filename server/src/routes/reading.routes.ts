import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const readingRouter = Router()
readingRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/reading/progress — All reading progress for user
 */
readingRouter.get('/progress', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const progress = await db.readingProgress.findMany({
      where: { userId },
      include: { losPage: { select: { losTitle: true, moduleId: true } } },
      orderBy: { lastReadAt: 'desc' },
    })
    res.json({ progress })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reading progress' })
  }
})

/**
 * GET /api/reading/progress/:pageId — Single page progress
 */
readingRouter.get('/progress/:pageId', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const pageId = Array.isArray(req.params.pageId) ? req.params.pageId[0] : req.params.pageId

    const progress = await db.readingProgress.findUnique({
      where: { userId_losPageId: { userId, losPageId: pageId } },
    })
    res.json({ progress: progress ?? null })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch page progress' })
  }
})

/**
 * POST /api/reading/progress/:pageId — Update reading progress
 */
readingRouter.post('/progress/:pageId', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const pageId = Array.isArray(req.params.pageId) ? req.params.pageId[0] : req.params.pageId
    const { scrollPercent, confidence, timeSpent } = req.body

    const progress = await db.readingProgress.upsert({
      where: { userId_losPageId: { userId, losPageId: pageId } },
      create: {
        userId,
        losPageId: pageId,
        scrollPercent: scrollPercent ?? 0,
        confidence: confidence ?? 0,
        timeSpent: timeSpent ?? 0,
        lastReadAt: new Date(),
      },
      update: {
        ...(scrollPercent !== undefined && { scrollPercent }),
        ...(confidence !== undefined && { confidence }),
        ...(timeSpent !== undefined && { timeSpent: { increment: timeSpent } }),
        lastReadAt: new Date(),
      },
    })
    res.json({ progress })
  } catch (err) {
    res.status(500).json({ error: 'Failed to update reading progress' })
  }
})

/**
 * GET /api/reading/study-time — Aggregate study time stats
 */
readingRouter.get('/study-time', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const allProgress = await db.readingProgress.findMany({
      where: { userId },
      select: {
        timeSpent: true, scrollPercent: true, confidence: true, lastReadAt: true,
        losPage: { select: { moduleId: true, losTitle: true } },
      },
      orderBy: { lastReadAt: 'desc' },
    })

    const totalSeconds = allProgress.reduce((sum, p) => sum + p.timeSpent, 0)
    const totalMinutes = Math.round(totalSeconds / 60)
    const pagesRead = allProgress.filter(p => p.scrollPercent >= 50).length
    const pagesCompleted = allProgress.filter(p => p.scrollPercent >= 100).length
    const avgConfidence = allProgress.length > 0
      ? Math.round((allProgress.reduce((s, p) => s + p.confidence, 0) / allProgress.length) * 10) / 10
      : 0

    const moduleMap = new Map<string, { time: number; pages: number; completed: number }>()
    for (const p of allProgress) {
      const mid = p.losPage.moduleId
      const cur = moduleMap.get(mid) ?? { time: 0, pages: 0, completed: 0 }
      cur.time += p.timeSpent
      cur.pages += 1
      if (p.scrollPercent >= 100) cur.completed += 1
      moduleMap.set(mid, cur)
    }

    const byModule = Array.from(moduleMap.entries()).map(([moduleId, data]) => ({
      moduleId,
      timeMinutes: Math.round(data.time / 60),
      pagesStudied: data.pages,
      pagesCompleted: data.completed,
    })).sort((a, b) => b.timeMinutes - a.timeMinutes)

    const daily: { date: string; minutes: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().slice(0, 10)
      const dayMinutes = allProgress
        .filter(p => p.lastReadAt && p.lastReadAt.toISOString().slice(0, 10) === dateStr)
        .reduce((s, p) => s + p.timeSpent, 0)
      daily.push({ date: dateStr, minutes: Math.round(dayMinutes / 60) })
    }

    res.json({ totalMinutes, totalHours: Math.round(totalMinutes / 60 * 10) / 10, pagesRead, pagesCompleted, avgConfidence, byModule, daily })
  } catch (err) {
    res.status(500).json({ error: 'Failed to get study time' })
  }
})