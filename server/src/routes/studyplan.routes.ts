import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'
import { getModuleCatalog } from '../catalog'

export const studyPlanRouter = Router()
studyPlanRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

// CFA Level I topic weights
const TOPIC_WEIGHTS: Record<string, number> = {
  'Ethical and Professional Standards': 15,
  'Quantitative Methods': 6,
  'Economics': 6,
  'Financial Statement Analysis': 11,
  'Corporate Issuers': 6,
  'Equity Investments': 11,
  'Fixed Income': 11,
  'Derivatives': 6,
  'Alternative Investments': 6,
  'Portfolio Management': 6,
}

/**
 * GET /api/study-plan/today — Adaptive Daily Study Plan
 */
studyPlanRouter.get('/today', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)

    // Get user exam date
    const user = await db.user.findUnique({ where: { id: userId }, select: { examDate: true } })
    const examDate = user?.examDate ? new Date(user.examDate) : null
    const daysUntilExam = examDate
      ? Math.max(0, Math.ceil((examDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
      : null

    // Get all LOS items with status
    const losItems = await db.losItem.findMany({
      where: { userId },
      select: { id: true, title: true, topic: true, status: true, moduleId: true },
    })

    // Get due reviews (spaced repetition)
    const dueReviews = await db.readingProgress.findMany({
      where: {
        userId,
        nextReviewAt: { lte: new Date() },
      },
      include: { losPage: { select: { id: true, losTitle: true, moduleId: true } } },
      orderBy: { nextReviewAt: 'asc' },
      take: 5,
    })

    // Get weak LOS (low confidence, low scroll)
    const weakProgress = await db.readingProgress.findMany({
      where: {
        userId,
        OR: [
          { confidence: { lte: 2 } },
          { scrollPercent: { lt: 50 } },
        ],
      },
      include: { losPage: { select: { id: true, losTitle: true, moduleId: true } } },
      orderBy: { confidence: 'asc' },
      take: 5,
    })

    // Get recent mistakes not retested
    const unretestedMistakes = await db.mistakeEntry.findMany({
      where: { userId, retested: false },
      orderBy: { createdAt: 'desc' },
      take: 3,
    })

    // Calculate topic coverage gaps based on weights
    const topicCounts: Record<string, { total: number; mastered: number }> = {}
    for (const item of losItems) {
      if (!topicCounts[item.topic]) topicCounts[item.topic] = { total: 0, mastered: 0 }
      topicCounts[item.topic].total++
      if (item.status === 'MASTERED') topicCounts[item.topic].mastered++
    }

    const topicGaps = Object.entries(TOPIC_WEIGHTS)
      .map(([topic, weight]) => {
        const counts = topicCounts[topic] ?? { total: 0, mastered: 0 }
        const masteryRate = counts.total > 0 ? counts.mastered / counts.total : 0
        const gap = weight * (1 - masteryRate) // Higher = more urgent
        return { topic, weight, masteryRate: Math.round(masteryRate * 100), gap: Math.round(gap * 10) / 10 }
      })
      .sort((a, b) => b.gap - a.gap)

    // Find new LOS to study (from weakest topics first)
    const newToStudy: Array<{ id: string; title: string; topic: string; moduleId: string | null }> = []
    for (const gap of topicGaps) {
      if (newToStudy.length >= 3) break
      const available = losItems.filter(
        (i) => i.topic === gap.topic && (i.status === 'TODO' || i.status === 'IN_PROGRESS'),
      )
      for (const item of available.slice(0, 2)) {
        if (newToStudy.length < 3) {
          newToStudy.push({ id: item.id, title: item.title, topic: item.topic, moduleId: item.moduleId })
        }
      }
    }

    // Check which modules have generated content
    const generatedModules = await db.losPage.groupBy({
      by: ['moduleId'],
      _count: true,
    })
    const generatedModuleSet = new Set(generatedModules.map(g => g.moduleId))

    // For study tasks, find first available LOS page in the module
    async function findPageForModule(moduleId: string | null): Promise<string | undefined> {
      if (!moduleId) return undefined
      const page = await db.losPage.findFirst({
        where: { moduleId },
        select: { id: true },
        orderBy: { order: 'asc' },
      })
      return page?.id
    }

    // Build today's plan
    const tasks: Array<{
      type: 'review' | 'study' | 'retest' | 'weak_review'
      priority: number
      title: string
      description: string
      pageId?: string
      moduleId?: string
      mistakeId?: string
      topic?: string
      estimatedMinutes: number
      needsGeneration?: boolean
    }> = []

    // 1. Due reviews (highest priority)
    for (const r of dueReviews) {
      tasks.push({
        type: 'review',
        priority: 1,
        title: r.losPage.losTitle,
        description: 'Spaced repetition review due',
        pageId: r.losPage.id,
        moduleId: r.losPage.moduleId,
        estimatedMinutes: 10,
      })
    }

    // 2. Retest mistakes
    for (const m of unretestedMistakes) {
      tasks.push({
        type: 'retest',
        priority: 2,
        title: m.question.slice(0, 80) + (m.question.length > 80 ? '…' : ''),
        description: `Mistake in ${m.topic || 'Unknown topic'}`,
        mistakeId: m.id,
        topic: m.topic,
        estimatedMinutes: 5,
      })
    }

    // 3. Weak LOS review
    for (const w of weakProgress) {
      if (!dueReviews.find((r) => r.losPageId === w.losPageId)) {
        tasks.push({
          type: 'weak_review',
          priority: 3,
          title: w.losPage.losTitle,
          description: `Confidence: ${w.confidence}/5, ${Math.round(w.scrollPercent)}% read`,
          pageId: w.losPage.id,
          moduleId: w.losPage.moduleId,
          estimatedMinutes: 15,
        })
      }
    }

    // 4. New material — check if content exists
    for (const n of newToStudy) {
      const modId = n.moduleId ?? undefined
      const hasContent = modId ? generatedModuleSet.has(modId) : false
      const pageId = hasContent && modId ? await findPageForModule(modId) : undefined

      tasks.push({
        type: 'study',
        priority: 4,
        title: n.title,
        description: hasContent ? `New material — ${n.topic}` : `Content not yet generated — ${n.topic}`,
        moduleId: modId,
        pageId,
        topic: n.topic,
        estimatedMinutes: 20,
        needsGeneration: !hasContent,
      })
    }

    const totalEstimatedMinutes = tasks.reduce((s, t) => s + t.estimatedMinutes, 0)

    res.json({
      daysUntilExam,
      examDate: examDate?.toISOString() ?? null,
      tasks: tasks.sort((a, b) => a.priority - b.priority),
      totalEstimatedMinutes,
      topicGaps: topicGaps.slice(0, 5),
      summary: {
        reviewCount: dueReviews.length,
        weakCount: weakProgress.length,
        mistakeCount: unretestedMistakes.length,
        newCount: newToStudy.length,
      },
    })
  } catch (err) {
    console.error('Error generating study plan:', err)
    res.status(500).json({ error: 'Failed to generate study plan' })
  }
})

/**
 * GET /api/study-plan/weakness-radar — Weakness analysis
 */
studyPlanRouter.get('/weakness-radar', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)

    // Get all reading progress with page info
    const allProgress = await db.readingProgress.findMany({
      where: { userId },
      include: { losPage: { select: { id: true, losTitle: true, moduleId: true } } },
    })

    // Get quiz accuracy by module
    const quizAttempts = await db.quizAttempt.findMany({
      where: { userId },
      select: { moduleId: true, score: true, total: true, createdAt: true },
    })

    // Get mistakes count by topic
    const mistakes = await db.mistakeEntry.groupBy({
      by: ['topic'],
      where: { userId },
      _count: true,
    })

    const mistakesByTopic: Record<string, number> = {}
    for (const m of mistakes) {
      mistakesByTopic[m.topic] = m._count
    }

    // Score each LOS: risk = (5 - confidence) * 20 + (100 - scrollPct) * 0.3 + reviewDelay * 2
    const now = Date.now()
    const losRisk = allProgress.map((p) => {
      const confidenceScore = (5 - p.confidence) * 20 // 0-100, higher = weaker
      const readingScore = (100 - p.scrollPercent) * 0.3 // 0-30
      const reviewDelay = p.nextReviewAt
        ? Math.max(0, (now - new Date(p.nextReviewAt).getTime()) / (24 * 60 * 60 * 1000))
        : 0
      const delayScore = Math.min(reviewDelay * 2, 30) // 0-30
      const timeScore = p.timeSpent < 300 ? 20 : p.timeSpent < 600 ? 10 : 0 // Insufficient study time

      const riskScore = Math.round(confidenceScore + readingScore + delayScore + timeScore)
      return {
        losPageId: p.losPage.id,
        losTitle: p.losPage.losTitle,
        moduleId: p.losPage.moduleId,
        confidence: p.confidence,
        scrollPercent: Math.round(p.scrollPercent),
        timeSpentMin: Math.round(p.timeSpent / 60),
        reviewOverdueDays: Math.round(reviewDelay),
        riskScore: Math.min(riskScore, 100),
      }
    }).sort((a, b) => b.riskScore - a.riskScore)

    // Topic-level aggregation
    const catalog = await getModuleCatalog()
    const moduleTopicMap: Record<string, string> = {}
    for (const mod of catalog) {
      moduleTopicMap[mod.id] = mod.subjectName
    }

    const topicRisk: Record<string, { scores: number[]; count: number }> = {}
    for (const lr of losRisk) {
      const topic = moduleTopicMap[lr.moduleId] ?? 'Unknown'
      if (!topicRisk[topic]) topicRisk[topic] = { scores: [], count: 0 }
      topicRisk[topic].scores.push(lr.riskScore)
      topicRisk[topic].count++
    }

    const topicRadar = Object.entries(topicRisk).map(([topic, data]) => ({
      topic,
      avgRisk: Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length),
      losCount: data.count,
      mistakeCount: mistakesByTopic[topic] ?? 0,
      weight: TOPIC_WEIGHTS[topic] ?? 0,
    })).sort((a, b) => b.avgRisk - a.avgRisk)

    res.json({
      topRiskyLos: losRisk.slice(0, 10),
      topicRadar,
      quizAccuracy: quizAttempts.length > 0
        ? Math.round((quizAttempts.reduce((s, q) => s + q.score, 0) / quizAttempts.reduce((s, q) => s + q.total, 0)) * 100)
        : null,
    })
  } catch (err) {
    console.error('Error computing weakness radar:', err)
    res.status(500).json({ error: 'Failed to compute weakness radar' })
  }
})