import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import {
  getModuleGenerationStatus,
  getModulePages,
  getLosPage,
  triggerModuleGeneration,
} from '../services/contentGenerator'
import { db } from '../db'

export const contentRouter = Router()

// All content routes require authentication
contentRouter.use(requireAuth)

function param(req: Request, name: string): string {
  const val = req.params[name]
  return Array.isArray(val) ? val[0] : val
}

/**
 * GET /api/content/module/:moduleId/status
 */
contentRouter.get('/module/:moduleId/status', async (req: Request, res: Response) => {
  try {
    const status = await getModuleGenerationStatus(param(req, 'moduleId'))
    res.json({ status })
  } catch (err) {
    console.error('Error getting module status:', err)
    res.status(500).json({ error: 'Failed to get module status' })
  }
})

/**
 * POST /api/content/module/:moduleId/generate
 */
contentRouter.post('/module/:moduleId/generate', async (req: Request, res: Response) => {
  try {
    const moduleId = param(req, 'moduleId')

    const current = await getModuleGenerationStatus(moduleId)
    if (current.status === 'generating') {
      res.json({ message: 'Generation already in progress', status: current })
      return
    }

    await triggerModuleGeneration(moduleId)
    const updated = await getModuleGenerationStatus(moduleId)
    res.json({ message: 'Generation started', status: updated })
  } catch (err) {
    console.error('Error triggering generation:', err)
    res.status(500).json({ error: 'Failed to trigger generation' })
  }
})

/**
 * GET /api/content/module/:moduleId/pages
 */
contentRouter.get('/module/:moduleId/pages', async (req: Request, res: Response) => {
  try {
    const pages = await getModulePages(param(req, 'moduleId'))
    res.json({ pages })
  } catch (err) {
    console.error('Error getting module pages:', err)
    res.status(500).json({ error: 'Failed to get module pages' })
  }
})

/**
 * GET /api/content/page/:pageId
 */
contentRouter.get('/page/:pageId', async (req: Request, res: Response) => {
  try {
    const page = await getLosPage(param(req, 'pageId'))
    if (!page) {
      res.status(404).json({ error: 'Page not found' })
      return
    }
    res.json({ page })
  } catch (err) {
    console.error('Error getting LOS page:', err)
    res.status(500).json({ error: 'Failed to get LOS page' })
  }
})

/**
 * POST /api/content/page/:pageId/progress
 */
contentRouter.post('/page/:pageId/progress', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId
    const pageId = param(req, 'pageId')
    const { scrollPercent, confidence, timeSpent } = req.body

    const progress = await db.readingProgress.upsert({
      where: {
        userId_losPageId: { userId, losPageId: pageId },
      },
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
    console.error('Error updating progress:', err)
    res.status(500).json({ error: 'Failed to update progress' })
  }
})

/**
 * GET /api/content/page/:pageId/progress
 */
contentRouter.get('/page/:pageId/progress', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId
    const pageId = param(req, 'pageId')

    const progress = await db.readingProgress.findUnique({
      where: {
        userId_losPageId: { userId, losPageId: pageId },
      },
    })

    res.json({ progress: progress ?? null })
  } catch (err) {
    console.error('Error getting progress:', err)
    res.status(500).json({ error: 'Failed to get progress' })
  }
})

/**
 * POST /api/content/seed-batch — Trigger generation for multiple modules
 */
contentRouter.post('/seed-batch', async (req: Request, res: Response) => {
  try {
    const { moduleIds } = req.body
    if (!Array.isArray(moduleIds) || moduleIds.length === 0) {
      res.status(400).json({ error: 'moduleIds array required' })
      return
    }

    const results: Array<{ moduleId: string; status: string }> = []
    for (const moduleId of moduleIds.slice(0, 5)) {
      const current = await getModuleGenerationStatus(moduleId)
      if (current.status === 'done') {
        results.push({ moduleId, status: 'already_done' })
        continue
      }
      if (current.status === 'generating') {
        results.push({ moduleId, status: 'already_generating' })
        continue
      }
      await triggerModuleGeneration(moduleId)
      results.push({ moduleId, status: 'started' })
    }

    res.json({ results })
  } catch (err) {
    console.error('Error in seed-batch:', err)
    res.status(500).json({ error: 'Failed to start batch generation' })
  }
})

/**
 * GET /api/content/generate/:moduleId — Alias for POST generate
 */
contentRouter.get('/generate/:moduleId', async (req: Request, res: Response) => {
  try {
    const moduleId = param(req, 'moduleId')
    const status = await getModuleGenerationStatus(moduleId)
    res.json({ status })
  } catch (err) {
    res.status(500).json({ error: 'Failed to get generation status' })
  }
})

/**
 * POST /api/content/generate/:moduleId — Alias for module generate
 */
contentRouter.post('/generate/:moduleId', async (req: Request, res: Response) => {
  try {
    const moduleId = param(req, 'moduleId')
    const current = await getModuleGenerationStatus(moduleId)
    if (current.status === 'generating') {
      res.json({ message: 'Already generating', status: current })
      return
    }
    await triggerModuleGeneration(moduleId)
    const updated = await getModuleGenerationStatus(moduleId)
    res.json({ message: 'Generation started', status: updated })
  } catch (err) {
    res.status(500).json({ error: 'Failed to trigger generation' })
  }
})

/**
 * GET /api/content/status/:moduleId — Alias for module status
 */
contentRouter.get('/status/:moduleId', async (req: Request, res: Response) => {
  try {
    const status = await getModuleGenerationStatus(param(req, 'moduleId'))
    res.json({ status })
  } catch (err) {
    res.status(500).json({ error: 'Failed to get status' })
  }
})

/**
 * GET /api/content/pages/:moduleId — Alias for module pages
 */
contentRouter.get('/pages/:moduleId', async (req: Request, res: Response) => {
  try {
    const pages = await getModulePages(param(req, 'moduleId'))
    res.json({ pages })
  } catch (err) {
    res.status(500).json({ error: 'Failed to get pages' })
  }
})

/**
 * GET /api/content/study-time — Aggregate study time stats
 */
contentRouter.get('/study-time', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId

    const allProgress = await db.readingProgress.findMany({
      where: { userId },
      select: {
        timeSpent: true,
        scrollPercent: true,
        confidence: true,
        lastReadAt: true,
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

    // Per-module breakdown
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

    // Daily study time for last 7 days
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

    // Recent activity
    const recentActivity = allProgress.slice(0, 10).map(p => ({
      losTitle: p.losPage.losTitle,
      moduleId: p.losPage.moduleId,
      timeMinutes: Math.round(p.timeSpent / 60),
      scrollPercent: Math.round(p.scrollPercent),
      confidence: p.confidence,
      lastReadAt: p.lastReadAt?.toISOString() ?? null,
    }))

    res.json({
      totalMinutes,
      totalHours: Math.round(totalMinutes / 60 * 10) / 10,
      pagesRead,
      pagesCompleted,
      avgConfidence,
      byModule,
      daily,
      recentActivity,
    })
  } catch (err) {
    console.error('Error getting study time:', err)
    res.status(500).json({ error: 'Failed to get study time' })
  }
})
