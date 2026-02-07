import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const goalsRouter = Router()
goalsRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) // Monday
  d.setDate(diff)
  return d
}

/**
 * GET /api/goals/current — Get or create current week's goal
 */
goalsRouter.get('/current', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const weekStart = getWeekStart()

    let goal = await db.weeklyGoal.findUnique({
      where: { userId_weekStart: { userId, weekStart } },
    })

    if (!goal) {
      // Auto-create with defaults
      goal = await db.weeklyGoal.create({
        data: { userId, weekStart },
      })
    }

    // Calculate actuals from real data
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 7)

    // Hours studied this week
    const progressThisWeek = await db.readingProgress.findMany({
      where: {
        userId,
        lastReadAt: { gte: weekStart, lt: weekEnd },
      },
      select: { timeSpent: true },
    })
    const hoursActual = Math.round((progressThisWeek.reduce((s, p) => s + p.timeSpent, 0) / 3600) * 10) / 10

    // LOS mastered this week
    const masteredThisWeek = await db.losItem.count({
      where: {
        userId,
        status: 'MASTERED',
        updatedAt: { gte: weekStart, lt: weekEnd },
      },
    })

    // Quiz avg score this week
    const quizzesThisWeek = await db.quizAttempt.findMany({
      where: {
        userId,
        createdAt: { gte: weekStart, lt: weekEnd },
      },
      select: { score: true, total: true },
    })
    const quizActual = quizzesThisWeek.length > 0
      ? Math.round((quizzesThisWeek.reduce((s, q) => s + q.score, 0) / quizzesThisWeek.reduce((s, q) => s + q.total, 0)) * 100)
      : 0

    // Update actuals
    const updated = await db.weeklyGoal.update({
      where: { id: goal.id },
      data: { hoursActual, losActual: masteredThisWeek, quizActual },
    })

    res.json({ goal: updated })
  } catch (err) {
    console.error('Error fetching goal:', err)
    res.status(500).json({ error: 'Failed to fetch goal' })
  }
})

/**
 * PATCH /api/goals/current — Update current week targets
 */
goalsRouter.patch('/current', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const weekStart = getWeekStart()
    const { hoursTarget, losTarget, quizTarget } = req.body

    const goal = await db.weeklyGoal.upsert({
      where: { userId_weekStart: { userId, weekStart } },
      create: {
        userId,
        weekStart,
        hoursTarget: hoursTarget ?? 10,
        losTarget: losTarget ?? 5,
        quizTarget: quizTarget ?? 80,
      },
      update: {
        ...(hoursTarget !== undefined && { hoursTarget }),
        ...(losTarget !== undefined && { losTarget }),
        ...(quizTarget !== undefined && { quizTarget }),
      },
    })

    res.json({ goal })
  } catch (err) {
    console.error('Error updating goal:', err)
    res.status(500).json({ error: 'Failed to update goal' })
  }
})

/**
 * GET /api/goals/history — Past weeks
 */
goalsRouter.get('/history', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const goals = await db.weeklyGoal.findMany({
      where: { userId },
      orderBy: { weekStart: 'desc' },
      take: 12,
    })
    res.json({ goals })
  } catch (err) {
    console.error('Error fetching goal history:', err)
    res.status(500).json({ error: 'Failed to fetch goal history' })
  }
})