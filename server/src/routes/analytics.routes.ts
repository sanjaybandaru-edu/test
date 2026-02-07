import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const analyticsRouter = Router()
analyticsRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/analytics/overview — Dashboard analytics
 */
analyticsRouter.get('/overview', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)

    const [losItems, quizAttempts, studyLogs, readingProgress, mistakes] = await Promise.all([
      db.losItem.findMany({ where: { userId }, select: { status: true, topic: true } }),
      db.quizAttempt.findMany({ where: { userId }, select: { score: true, total: true, createdAt: true, moduleId: true }, orderBy: { createdAt: 'desc' } }),
      db.studyLog.findMany({ where: { userId }, select: { minutes: true, createdAt: true }, orderBy: { createdAt: 'desc' } }),
      db.readingProgress.findMany({ where: { userId }, select: { scrollPercent: true, confidence: true, timeSpent: true, lastReadAt: true, losPage: { select: { moduleId: true } } } }),
      db.mistakeEntry.count({ where: { userId } }),
    ])

    // LOS status breakdown
    const statusCounts = { todo: 0, in_progress: 0, review: 0, mastered: 0 }
    for (const item of losItems) {
      if (item.status === 'TODO') statusCounts.todo++
      else if (item.status === 'IN_PROGRESS') statusCounts.in_progress++
      else if (item.status === 'REVIEW') statusCounts.review++
      else if (item.status === 'MASTERED') statusCounts.mastered++
    }

    // Topic mastery
    const topicMap: Record<string, { total: number; mastered: number }> = {}
    for (const item of losItems) {
      if (!topicMap[item.topic]) topicMap[item.topic] = { total: 0, mastered: 0 }
      topicMap[item.topic].total++
      if (item.status === 'MASTERED') topicMap[item.topic].mastered++
    }
    const topicMastery = Object.entries(topicMap).map(([topic, d]) => ({
      topic, total: d.total, mastered: d.mastered,
      rate: d.total > 0 ? Math.round((d.mastered / d.total) * 100) : 0,
    })).sort((a, b) => a.rate - b.rate)

    // Quiz performance
    const quizStats = {
      totalAttempts: quizAttempts.length,
      avgScore: quizAttempts.length > 0
        ? Math.round((quizAttempts.reduce((s, q) => s + q.score, 0) / quizAttempts.reduce((s, q) => s + q.total, 0)) * 100)
        : 0,
      recentScores: quizAttempts.slice(0, 10).map(q => ({
        score: q.score, total: q.total,
        pct: Math.round((q.score / q.total) * 100),
        date: q.createdAt.toISOString(),
      })),
    }

    // Study time
    const totalStudyMinutes = studyLogs.reduce((s, l) => s + l.minutes, 0)
      + Math.round(readingProgress.reduce((s, p) => s + p.timeSpent, 0) / 60)

    // Daily activity (last 30 days)
    const dailyActivity: Record<string, number> = {}
    for (let i = 29; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      dailyActivity[d.toISOString().slice(0, 10)] = 0
    }
    for (const log of studyLogs) {
      const key = log.createdAt.toISOString().slice(0, 10)
      if (dailyActivity[key] !== undefined) dailyActivity[key] += log.minutes
    }
    for (const rp of readingProgress) {
      if (rp.lastReadAt) {
        const key = rp.lastReadAt.toISOString().slice(0, 10)
        if (dailyActivity[key] !== undefined) dailyActivity[key] += Math.round(rp.timeSpent / 60)
      }
    }

    const activity = Object.entries(dailyActivity).map(([date, minutes]) => ({ date, minutes }))

    // Study streak
    let streak = 0
    const walker = new Date()
    walker.setHours(0, 0, 0, 0)
    while (streak < 365) {
      const key = walker.toISOString().slice(0, 10)
      if ((dailyActivity[key] ?? 0) > 0) { streak++; walker.setDate(walker.getDate() - 1) }
      else break
    }

    res.json({
      losTotal: losItems.length,
      statusCounts,
      completionRate: losItems.length > 0 ? Math.round((statusCounts.mastered / losItems.length) * 100) : 0,
      topicMastery,
      quizStats,
      totalStudyMinutes,
      totalStudyHours: Math.round(totalStudyMinutes / 60 * 10) / 10,
      studyStreak: streak,
      mistakeCount: mistakes,
      activity,
    })
  } catch (err) {
    console.error('Analytics error:', err)
    res.status(500).json({ error: 'Failed to fetch analytics' })
  }
})

/**
 * GET /api/analytics/subject-progress — Progress per subject/topic
 */
analyticsRouter.get('/subject-progress', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const losItems = await db.losItem.findMany({
      where: { userId },
      select: { topic: true, status: true },
    })

    const topicMap: Record<string, { total: number; mastered: number; inProgress: number; review: number }> = {}
    for (const item of losItems) {
      if (!topicMap[item.topic]) topicMap[item.topic] = { total: 0, mastered: 0, inProgress: 0, review: 0 }
      topicMap[item.topic].total++
      if (item.status === 'MASTERED') topicMap[item.topic].mastered++
      else if (item.status === 'IN_PROGRESS') topicMap[item.topic].inProgress++
      else if (item.status === 'REVIEW') topicMap[item.topic].review++
    }

    const subjects = Object.entries(topicMap).map(([topic, d]) => ({
      topic,
      total: d.total,
      mastered: d.mastered,
      inProgress: d.inProgress,
      review: d.review,
      completionRate: d.total > 0 ? Math.round((d.mastered / d.total) * 100) : 0,
    })).sort((a, b) => b.total - a.total)

    res.json({ subjects })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch subject progress' })
  }
})