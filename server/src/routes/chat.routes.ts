import { Router, type Request, type Response } from 'express'
import { requireAuth } from '../auth'
import { db } from '../db'
import { generateWithModel } from '../gemini'
import { buildChatSystemPrompt } from '../prompts'

export const chatRouter = Router()
chatRouter.use(requireAuth)

function param(req: Request, name: string): string {
  const val = req.params[name]
  return Array.isArray(val) ? val[0] : val
}

/**
 * POST /api/chat/sessions — Create a new chat session
 */
chatRouter.post('/sessions', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId
    const { losPageId, title } = req.body

    const session = await db.chatSession.create({
      data: {
        userId,
        losPageId: losPageId ?? null,
        title: title ?? 'New Chat',
      },
    })

    res.status(201).json({ session })
  } catch (err) {
    console.error('Error creating chat session:', err)
    res.status(500).json({ error: 'Failed to create chat session' })
  }
})

/**
 * GET /api/chat/sessions — List user's chat sessions
 */
chatRouter.get('/sessions', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId

    const sessions = await db.chatSession.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        title: true,
        losPageId: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    })

    res.json({ sessions })
  } catch (err) {
    console.error('Error listing sessions:', err)
    res.status(500).json({ error: 'Failed to list sessions' })
  }
})

/**
 * GET /api/chat/sessions/:id/messages — Get messages for a session
 */
chatRouter.get('/sessions/:id/messages', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId
    const sessionId = param(req, 'id')

    const session = await db.chatSession.findFirst({
      where: { id: sessionId, userId },
    })

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    const messages = await db.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    })

    res.json({ messages })
  } catch (err) {
    console.error('Error getting messages:', err)
    res.status(500).json({ error: 'Failed to get messages' })
  }
})

/**
 * POST /api/chat/contextual — Quick contextual chat (no session required)
 */
chatRouter.post('/contextual', async (req: Request, res: Response) => {
  try {
    const { losPageId, question } = req.body
    if (!question) { res.status(400).json({ error: 'question is required' }); return }

    let context: { losTitle?: string; sectionContent?: string } = {}
    if (losPageId) {
      const page = await db.losPage.findUnique({
        where: { id: losPageId },
        select: { losTitle: true, content: true },
      })
      if (page) {
        context.losTitle = page.losTitle
        const pc = page.content as Record<string, unknown>
        if (pc?.sections) context.sectionContent = JSON.stringify(pc.sections).substring(0, 5000)
      }
    }

    const systemPrompt = buildChatSystemPrompt(context)
    const prompt = `${systemPrompt}\n\nStudent: ${question}\n\nAssistant:`
    const answer = await generateWithModel('lite', prompt, { temperature: 0.7 })
    res.json({ answer })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Chat failed'
    res.status(500).json({ error: msg })
  }
})

/**
 * POST /api/chat/general — General CFA chat (no page context)
 */
chatRouter.post('/general', async (req: Request, res: Response) => {
  try {
    const { question } = req.body
    if (!question) { res.status(400).json({ error: 'question is required' }); return }

    const systemPrompt = buildChatSystemPrompt({})
    const prompt = `${systemPrompt}\n\nStudent: ${question}\n\nAssistant:`
    const answer = await generateWithModel('lite', prompt, { temperature: 0.7 })
    res.json({ answer })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Chat failed'
    res.status(500).json({ error: msg })
  }
})

/**
 * POST /api/chat/sessions/:id/messages — Send a message and get AI response
 */
chatRouter.post('/sessions/:id/messages', async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId: string }).userId
    const sessionId = param(req, 'id')
    const { content } = req.body

    if (!content || typeof content !== 'string') {
      res.status(400).json({ error: 'Message content is required' })
      return
    }

    const session = await db.chatSession.findFirst({
      where: { id: sessionId, userId },
      include: {
        losPage: { select: { losTitle: true, moduleId: true, content: true } },
        messages: { orderBy: { createdAt: 'asc' }, take: 20 },
      },
    })

    if (!session) {
      res.status(404).json({ error: 'Session not found' })
      return
    }

    // Save user message
    const userMsg = await db.chatMessage.create({
      data: { sessionId, role: 'user', content },
    })

    // Build context
    const context: { losTitle?: string; moduleTitle?: string; sectionContent?: string } = {}
    if (session.losPage) {
      context.losTitle = session.losPage.losTitle
      const pageContent = session.losPage.content as Record<string, unknown>
      if (pageContent?.sections) {
        context.sectionContent = JSON.stringify(pageContent.sections).substring(0, 5000)
      }
    }

    // Build conversation history
    const systemPrompt = buildChatSystemPrompt(context)
    const history = session.messages
      .map((m) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${m.content}`)
      .join('\n\n')

    const fullPrompt = `${systemPrompt}\n\nConversation so far:\n${history}\n\nStudent: ${content}\n\nAssistant:`

    // Generate AI response
    const aiResponse = await generateWithModel('lite', fullPrompt, { temperature: 0.7 })

    const assistantMsg = await db.chatMessage.create({
      data: { sessionId, role: 'assistant', content: aiResponse },
    })

    // Update session timestamp
    await db.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    })

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    })
  } catch (err) {
    console.error('Error in chat:', err)
    const message = err instanceof Error ? err.message : 'Chat failed'
    res.status(500).json({ error: message })
  }
})