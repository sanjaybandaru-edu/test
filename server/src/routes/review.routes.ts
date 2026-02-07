import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'
import { calculateSM2, confidenceToQuality } from '../services/sm2'

export const reviewRouter = Router()
reviewRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/reviews/due — Get due review items
 */
reviewRouter.get('/due', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const now = new Date()

    const dueItems = await db.readingProgress.findMany({
      where: {
        userId,
        nextReviewAt: { lte: now },
      },
      include: {
        losPage: { select: { losTitle: true, moduleId: true } },
      },
      orderBy: { nextReviewAt: 'asc' },
      take: 20,
    })

    // Also get upcoming reviews for calendar
    const upcomingItems = await db.readingProgress.findMany({
      where: {
        userId,
        nextReviewAt: { gt: now },
      },
      include: {
        losPage: { select: { losTitle: true, moduleId: true } },
      },
      orderBy: { nextReviewAt: 'asc' },
      take: 50,
    })

    res.json({ dueItems, items: [...dueItems, ...upcomingItems] })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch due reviews' })
  }
})

/**
 * GET /api/reviews/stats — Get review statistics
 */
reviewRouter.get('/stats', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const now = new Date()

    const [totalReviewed, dueCount, upcomingCount] = await Promise.all([
      db.readingProgress.count({ where: { userId, repetitions: { gt: 0 } } }),
      db.readingProgress.count({ where: { userId, nextReviewAt: { lte: now } } }),
      db.readingProgress.count({
        where: {
          userId,
          nextReviewAt: {
            gt: now,
            lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      }),
    ])

    res.json({ totalReviewed, dueCount, upcomingCount })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch review stats' })
  }
})

/**
 * POST /api/reviews/:progressId/review — Submit a review rating
 */
reviewRouter.post('/:progressId/review', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const val = req.params.progressId
    const progressId = Array.isArray(val) ? val[0] : val
    const { confidence } = req.body

    const progress = await db.readingProgress.findFirst({
      where: { id: progressId, userId },
    })

    if (!progress) {
      res.status(404).json({ error: 'Progress not found' })
      return
    }

    const quality = confidenceToQuality(confidence ?? 3)
    const result = calculateSM2({
      quality,
      repetitions: progress.repetitions,
      interval: progress.interval,
      easeFactor: progress.easeFactor,
    })

    const updated = await db.readingProgress.update({
      where: { id: progressId },
      data: {
        repetitions: result.repetitions,
        interval: result.interval,
        easeFactor: result.easeFactor,
        nextReviewAt: result.nextReviewAt,
        confidence,
        lastReadAt: new Date(),
      },
    })

    res.json({ progress: updated })
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit review' })
  }
})