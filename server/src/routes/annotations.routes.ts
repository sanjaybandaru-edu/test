import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'

export const annotationsRouter = Router()
annotationsRouter.use(requireAuth)

function getUserId(req: Request): string {
  return (req as Request & { userId: string }).userId
}

function param(req: Request, name: string): string {
  const val = req.params[name]
  return Array.isArray(val) ? val[0] : val
}

// --- Bookmarks ---

annotationsRouter.get('/bookmarks', async (req: Request, res: Response) => {
  try {
    const bookmarks = await db.bookmark.findMany({
      where: { userId: getUserId(req) },
      orderBy: { createdAt: 'desc' },
      include: { losPage: { select: { losTitle: true, moduleId: true } } },
    })
    res.json({ bookmarks })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bookmarks' })
  }
})

annotationsRouter.post('/bookmarks', async (req: Request, res: Response) => {
  try {
    const { losPageId, label } = req.body
    const bookmark = await db.bookmark.upsert({
      where: {
        userId_losPageId: { userId: getUserId(req), losPageId },
      },
      create: {
        userId: getUserId(req),
        losPageId,
        label: label ?? null,
      },
      update: {
        label: label ?? null,
      },
    })
    res.status(201).json({ bookmark })
  } catch (err) {
    res.status(500).json({ error: 'Failed to create bookmark' })
  }
})

annotationsRouter.delete('/bookmarks/:id', async (req: Request, res: Response) => {
  try {
    const id = param(req, 'id')
    await db.bookmark.deleteMany({ where: { id, userId: getUserId(req) } })
    res.status(204).send()
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete bookmark' })
  }
})

// --- Notes (UserNote) ---

annotationsRouter.get('/notes', async (req: Request, res: Response) => {
  try {
    const notes = await db.userNote.findMany({
      where: { userId: getUserId(req) },
      orderBy: { updatedAt: 'desc' },
      include: { losPage: { select: { losTitle: true, moduleId: true } } },
    })
    res.json({ notes })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notes' })
  }
})

annotationsRouter.post('/notes', async (req: Request, res: Response) => {
  try {
    const { losPageId, content } = req.body
    const note = await db.userNote.create({
      data: {
        userId: getUserId(req),
        losPageId,
        content: content ?? '',
      },
    })
    res.status(201).json({ note })
  } catch (err) {
    res.status(500).json({ error: 'Failed to create note' })
  }
})

annotationsRouter.patch('/notes/:id', async (req: Request, res: Response) => {
  try {
    const id = param(req, 'id')
    const { content } = req.body
    const result = await db.userNote.updateMany({
      where: { id, userId: getUserId(req) },
      data: { content },
    })
    res.json({ updated: result.count })
  } catch (err) {
    res.status(500).json({ error: 'Failed to update note' })
  }
})

annotationsRouter.delete('/notes/:id', async (req: Request, res: Response) => {
  try {
    const id = param(req, 'id')
    await db.userNote.deleteMany({ where: { id, userId: getUserId(req) } })
    res.status(204).send()
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete note' })
  }
})

// --- Highlights ---

annotationsRouter.get('/highlights', async (req: Request, res: Response) => {
  try {
    const losPageId = req.query.losPageId as string | undefined
    const where: Record<string, unknown> = { userId: getUserId(req) }
    if (losPageId) where.losPageId = losPageId

    const highlights = await db.highlight.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { losPage: { select: { losTitle: true, moduleId: true } } },
    })
    res.json({ highlights })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch highlights' })
  }
})

annotationsRouter.post('/highlights', async (req: Request, res: Response) => {
  try {
    const { losPageId, text, startOffset, endOffset, color, sectionId } = req.body
    const highlight = await db.highlight.create({
      data: {
        userId: getUserId(req),
        losPageId,
        sectionId: sectionId ?? '',
        text: text ?? '',
        startOffset: startOffset ?? 0,
        endOffset: endOffset ?? 0,
        color: color ?? 'yellow',
      },
    })
    res.status(201).json({ highlight })
  } catch (err) {
    res.status(500).json({ error: 'Failed to create highlight' })
  }
})

annotationsRouter.delete('/highlights/:id', async (req: Request, res: Response) => {
  try {
    const id = param(req, 'id')
    await db.highlight.deleteMany({ where: { id, userId: getUserId(req) } })
    res.status(204).send()
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete highlight' })
  }
})
