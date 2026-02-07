import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { env } from './config'

export interface AuthenticatedRequest extends Request {
  userId?: string
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: '30d' })
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const token = authHeader.slice('Bearer '.length)

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload
    const userId = typeof payload.sub === 'string' ? payload.sub : null

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }

    req.userId = userId
    next()
  } catch {
    res.status(401).json({ error: 'Unauthorized' })
  }
}
