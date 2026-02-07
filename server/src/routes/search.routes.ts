import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const searchRouter = Router()
searchRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

/**
 * GET /api/search?q=keyword — Global search across all content
 */
searchRouter.get('/', async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req)
    const q = (req.query.q as string || '').trim()

    if (!q || q.length < 2) {
      res.json({ results: [], query: q })
      return
    }

    const searchTerm = q.toLowerCase()

    // Search in parallel
    const [losItems, notes, bookmarks, chatMessages, losPages, mistakes] = await Promise.all([
      // 1. LOS items
      db.losItem.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { topic: { contains: q, mode: 'insensitive' } },
            { notes: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, topic: true, status: true, moduleId: true },
        take: 10,
      }),

      // 2. User notes
      db.userNote.findMany({
        where: {
          userId,
          content: { contains: q, mode: 'insensitive' },
        },
        select: {
          id: true,
          content: true,
          losPageId: true,
          updatedAt: true,
          losPage: { select: { losTitle: true, moduleId: true } },
        },
        take: 10,
      }),

      // 3. Bookmarks
      db.bookmark.findMany({
        where: {
          userId,
          OR: [
            { label: { contains: q, mode: 'insensitive' } },
            { losPage: { losTitle: { contains: q, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true,
          label: true,
          losPageId: true,
          losPage: { select: { losTitle: true, moduleId: true } },
        },
        take: 10,
      }),

      // 4. Chat messages
      db.chatMessage.findMany({
        where: {
          content: { contains: q, mode: 'insensitive' },
          session: { userId },
        },
        select: {
          id: true,
          content: true,
          role: true,
          sessionId: true,
          session: { select: { title: true, losPageId: true } },
        },
        take: 10,
      }),

      // 5. Generated LOS pages (titles)
      db.generatedLosPage.findMany({
        where: {
          losTitle: { contains: q, mode: 'insensitive' },
        },
        select: { id: true, losTitle: true, moduleId: true, difficulty: true },
        take: 10,
      }),

      // 6. Mistakes
      db.mistakeEntry.findMany({
        where: {
          userId,
          OR: [
            { question: { contains: q, mode: 'insensitive' } },
            { explanation: { contains: q, mode: 'insensitive' } },
            { topic: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, question: true, topic: true, retested: true, createdAt: true },
        take: 10,
      }),
    ])

    // Combine results with type tags
    const results: Array<{
      type: 'los' | 'note' | 'bookmark' | 'chat' | 'page' | 'mistake'
      id: string
      title: string
      snippet: string
      link?: string
      meta?: Record<string, unknown>
    }> = []

    for (const item of losItems) {
      results.push({
        type: 'los',
        id: item.id,
        title: item.title,
        snippet: `${item.topic} · ${item.status}`,
        meta: { moduleId: item.moduleId, status: item.status },
      })
    }

    for (const note of notes) {
      results.push({
        type: 'note',
        id: note.id,
        title: note.losPage.losTitle,
        snippet: note.content.slice(0, 120) + (note.content.length > 120 ? '…' : ''),
        link: `/los/${note.losPageId}`,
        meta: { moduleId: note.losPage.moduleId },
      })
    }

    for (const bm of bookmarks) {
      results.push({
        type: 'bookmark',
        id: bm.id,
        title: bm.losPage.losTitle,
        snippet: bm.label ?? 'Bookmarked LOS',
        link: `/los/${bm.losPageId}`,
        meta: { moduleId: bm.losPage.moduleId },
      })
    }

    for (const msg of chatMessages) {
      results.push({
        type: 'chat',
        id: msg.id,
        title: msg.session.title ?? 'AI Chat',
        snippet: msg.content.slice(0, 120) + (msg.content.length > 120 ? '…' : ''),
        meta: { role: msg.role, sessionId: msg.sessionId },
      })
    }

    for (const page of losPages) {
      results.push({
        type: 'page',
        id: page.id,
        title: page.losTitle,
        snippet: `Module: ${page.moduleId.replace(/_/g, ' ')} · ${page.difficulty}`,
        link: `/los/${page.id}`,
        meta: { moduleId: page.moduleId },
      })
    }

    for (const m of mistakes) {
      results.push({
        type: 'mistake',
        id: m.id,
        title: m.question.slice(0, 80),
        snippet: `${m.topic} · ${m.retested ? 'Retested' : 'Needs retest'}`,
        meta: { retested: m.retested },
      })
    }

    res.json({ results, query: q, totalCount: results.length })
  } catch (err) {
    console.error('Error searching:', err)
    res.status(500).json({ error: 'Search failed' })
  }
})