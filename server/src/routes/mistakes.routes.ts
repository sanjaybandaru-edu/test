import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const mistakesRouter = Router()
mistakesRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/mistakes — List all mistakes
 */
mistakesRouter.get('/', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const { topic, retested } = req.query

    const where: Record<string, unknown> = { userId }
    if (topic && topic !== 'all') where.topic = topic
    if (retested === 'true') where.retested = true
    if (retested === 'false') where.retested = false

    const mistakes = await db.mistakeEntry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    res.json({ mistakes })
  } catch (err) {
    console.error('Error fetching mistakes:', err)
    res.status(500).json({ error: 'Failed to fetch mistakes' })
  }
})

/**
 * POST /api/mistakes — Add a mistake
 */
mistakesRouter.post('/', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const { question, userAnswer, correctAnswer, explanation, topic, tags, moduleId, losPageId, losItemId } = req.body

    const mistake = await db.mistakeEntry.create({
      data: {
        userId,
        question,
        userAnswer,
        correctAnswer,
        explanation: explanation ?? '',
        topic: topic ?? '',
        tags: tags ?? '',
        moduleId: moduleId ?? null,
        losPageId: losPageId ?? null,
        losItemId: losItemId ?? null,
      },
    })

    res.status(201).json({ mistake })
  } catch (err) {
    console.error('Error creating mistake:', err)
    res.status(500).json({ error: 'Failed to create mistake' })
  }
})

/**
 * PATCH /api/mistakes/:id/retest — Mark mistake as retested
 */
mistakesRouter.patch('/:id/retest', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const id = req.params.id

    const result = await db.mistakeEntry.updateMany({
      where: { id, userId },
      data: { retested: true, retestedAt: new Date() },
    })

    res.json({ updated: result.count })
  } catch (err) {
    console.error('Error retesting mistake:', err)
    res.status(500).json({ error: 'Failed to update mistake' })
  }
})

/**
 * DELETE /api/mistakes/:id
 */
mistakesRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    await db.mistakeEntry.deleteMany({ where: { id: req.params.id, userId } })
    res.status(204).send()
  } catch (err) {
    console.error('Error deleting mistake:', err)
    res.status(500).json({ error: 'Failed to delete mistake' })
  }
})

/**
 * GET /api/mistakes/stats — Mistake statistics
 */
mistakesRouter.get('/stats', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)

    const [total, retested, byTopic] = await Promise.all([
      db.mistakeEntry.count({ where: { userId } }),
      db.mistakeEntry.count({ where: { userId, retested: true } }),
      db.mistakeEntry.groupBy({
        by: ['topic'],
        where: { userId },
        _count: true,
        orderBy: { _count: { topic: 'desc' } },
      }),
    ])

    res.json({
      total,
      retested,
      unretestedCount: total - retested,
      byTopic: byTopic.map((t) => ({ topic: t.topic || 'Unknown', count: t._count })),
    })
  } catch (err) {
    console.error('Error fetching mistake stats:', err)
    res.status(500).json({ error: 'Failed to fetch mistake stats' })
  }
})