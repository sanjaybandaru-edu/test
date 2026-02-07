import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const alertsRouter = Router()
alertsRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/alerts — Get unread alerts
 */
alertsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const alerts = await db.coachAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    })
    res.json({ alerts })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch alerts' })
  }
})

/**
 * POST /api/alerts/generate — Generate smart coach alerts
 */
alertsRouter.post('/generate', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const newAlerts: Array<{ type: string; message: string; data?: unknown }> = []

    // 1. Check for topics with no review in 3+ days
    const allProgress = await db.readingProgress.findMany({
      where: { userId },
      include: { losPage: { select: { moduleId: true, losTitle: true } } },
    })

    const moduleLastRead: Record<string, Date> = {}
    for (const p of allProgress) {
      const mid = p.losPage.moduleId
      if (p.lastReadAt) {
        if (!moduleLastRead[mid] || p.lastReadAt > moduleLastRead[mid]) {
          moduleLastRead[mid] = p.lastReadAt
        }
      }
    }

    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
    for (const [moduleId, lastRead] of Object.entries(moduleLastRead)) {
      if (lastRead < threeDaysAgo) {
        const daysSince = Math.round((Date.now() - lastRead.getTime()) / (24 * 60 * 60 * 1000))
        newAlerts.push({
          type: 'no_review',
          message: `No review in ${daysSince} days for module ${moduleId.replace(/_/g, ' ')}`,
          data: { moduleId, daysSince },
        })
      }
    }

    // 2. Check quiz accuracy trend (declining)
    const recentQuizzes = await db.quizAttempt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { score: true, total: true, createdAt: true },
    })

    if (recentQuizzes.length >= 4) {
      const recent3 = recentQuizzes.slice(0, 3)
      const older3 = recentQuizzes.slice(3, 6)
      const recentAvg = recent3.reduce((s, q) => s + q.score / q.total, 0) / recent3.length
      const olderAvg = older3.length > 0
        ? older3.reduce((s, q) => s + q.score / q.total, 0) / older3.length
        : recentAvg

      if (recentAvg < olderAvg - 0.1) {
        newAlerts.push({
          type: 'accuracy_drop',
          message: `Quiz accuracy is declining: ${Math.round(recentAvg * 100)}% → was ${Math.round(olderAvg * 100)}%`,
          data: { recentAvg: Math.round(recentAvg * 100), olderAvg: Math.round(olderAvg * 100) },
        })
      }
    }

    // 3. Check study streak risk
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayStr = today.toISOString().slice(0, 10)
    const studiedToday = allProgress.some(
      (p) => p.lastReadAt && p.lastReadAt.toISOString().slice(0, 10) === todayStr,
    )

    if (!studiedToday) {
      const studyLogs = await db.studyLog.findMany({
        where: { userId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      })
      if (studyLogs.length > 3) {
        newAlerts.push({
          type: 'streak_risk',
          message: "You haven't studied today! Keep your streak alive.",
        })
      }
    }

    // 4. Check goal progress
    const weekStart = new Date()
    weekStart.setHours(0, 0, 0, 0)
    const day = weekStart.getDay()
    weekStart.setDate(weekStart.getDate() - day + (day === 0 ? -6 : 1))

    const goal = await db.weeklyGoal.findUnique({
      where: { userId_weekStart: { userId, weekStart } },
    })

    if (goal) {
      const dayOfWeek = new Date().getDay() || 7 // 1=Mon, 7=Sun
      const expectedProgress = dayOfWeek / 7

      if (goal.hoursTarget > 0 && goal.hoursActual / goal.hoursTarget < expectedProgress * 0.5) {
        newAlerts.push({
          type: 'goal_behind',
          message: `Study hours behind: ${goal.hoursActual}h of ${goal.hoursTarget}h target (week ${Math.round(expectedProgress * 100)}% done)`,
          data: { hoursActual: goal.hoursActual, hoursTarget: goal.hoursTarget },
        })
      }
    }

    // 5. Check for overdue reviews
    const overdueCount = await db.readingProgress.count({
      where: { userId, nextReviewAt: { lt: new Date() } },
    })

    if (overdueCount > 5) {
      newAlerts.push({
        type: 'overdue_reviews',
        message: `You have ${overdueCount} overdue spaced repetition reviews!`,
        data: { overdueCount },
      })
    }

    // Save new alerts (avoid duplicates from today)
    const todayAlerts = await db.coachAlert.findMany({
      where: {
        userId,
        createdAt: { gte: today },
      },
      select: { type: true, message: true },
    })

    const existingTypes = new Set(todayAlerts.map((a) => a.type + ':' + a.message.slice(0, 30)))

    const toCreate = newAlerts.filter(
      (a) => !existingTypes.has(a.type + ':' + a.message.slice(0, 30)),
    )

    if (toCreate.length > 0) {
      await db.coachAlert.createMany({
        data: toCreate.map((a) => ({
          userId,
          type: a.type,
          message: a.message,
          data: a.data as object ?? undefined,
        })),
      })
    }

    const allAlerts = await db.coachAlert.findMany({
      where: { userId, read: false },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    res.json({ alerts: allAlerts, newCount: toCreate.length })
  } catch (err) {
    console.error('Error generating alerts:', err)
    res.status(500).json({ error: 'Failed to generate alerts' })
  }
})

/**
 * PATCH /api/alerts/:id/read — Mark alert as read
 */
alertsRouter.patch('/:id/read', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    await db.coachAlert.updateMany({
      where: { id: req.params.id, userId },
      data: { read: true },
    })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark alert as read' })
  }
})

/**
 * POST /api/alerts/read-all — Mark all as read
 */
alertsRouter.post('/read-all', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    await db.coachAlert.updateMany({
      where: { userId, read: false },
      data: { read: true },
    })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark alerts as read' })
  }
})