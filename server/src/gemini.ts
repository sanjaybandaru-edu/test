import { GoogleGenAI } from '@google/genai'
import { env } from './config'

const ai = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null

// Three-tier model strategy:
// - Pro: Heavy content generation from PDFs (gemini-2.5-pro-preview-06-05)
// - Flash: Quizzes, study packs, general assistant (gemini-2.5-flash-preview-05-20)
// - Lite: Contextual chat, quick responses (gemini-2.0-flash-lite)
export const MODELS = {
  pro: env.GEMINI_MODEL_PRO || 'gemini-2.5-pro',
  flash: env.GEMINI_MODEL_FLASH || env.GEMINI_MODEL || 'gemini-3-flash-preview',
  lite: env.GEMINI_MODEL_LITE || 'gemini-flash-lite-latest',
} as const

export type ModelTier = keyof typeof MODELS

export function parseJsonFromText(text: string): unknown {
  const trimmed = text.trim()
  
  console.log('[GEMINI] Raw response length:', trimmed.length)
  console.log('[GEMINI] Response preview:', trimmed.substring(0, 200))
  
  try {
    return JSON.parse(trimmed)
  } catch (err) {
    console.log('[GEMINI] Direct parse failed:', err instanceof Error ? err.message : String(err))
    
    // Try to extract JSON object or array using more robust regex
    const objMatch = trimmed.match(/\{[\s\S]*\}/)
    const arrMatch = trimmed.match(/\[[\s\S]*\]/)
    const match = objMatch || arrMatch
    
    if (!match) {
      console.error('[GEMINI] Could not extract JSON from response')
      throw new Error('Model did not return valid JSON')
    }
    
    console.log('[GEMINI] Extracted JSON length:', match[0].length)
    
    try {
      return JSON.parse(match[0])
    } catch (retryErr) {
      console.error('[GEMINI] Extracted JSON also invalid:', retryErr instanceof Error ? retryErr.message : String(retryErr))
      console.error('[GEMINI] Extracted content:', match[0].substring(0, 500))
      throw retryErr
    }
  }
}

export async function generateWithModel(
  tier: ModelTier,
  prompt: string,
  options?: { temperature?: number; maxTokens?: number },
): Promise<string> {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is missing. AI features are disabled.')
  }

  const response = await ai.models.generateContent({
    model: MODELS[tier],
    contents: prompt,
    config: {
      temperature: options?.temperature,
      maxOutputTokens: options?.maxTokens,
    },
  })

  const text = response.text
  if (!text) {
    throw new Error(`Empty AI response from ${MODELS[tier]}`)
  }

  return text
}

export async function generateJsonWithModel<T = unknown>(
  tier: ModelTier,
  prompt: string,
  options?: { temperature?: number; maxTokens?: number },
): Promise<T> {
  const text = await generateWithModel(tier, prompt, options)
  return parseJsonFromText(text) as T
}

// Legacy function — kept for backward compatibility
interface StudyPackInput {
  losTitle?: string
  moduleTitle: string
  moduleText: string
  questionCount: number
}

export async function generateStudyPack(input: StudyPackInput): Promise<unknown> {
  const prompt = [
    'You are a CFA Level I study coach.',
    'Create a compact study pack in strict JSON (no markdown).',
    'JSON shape:',
    '{"summary":"string","key_points":["string"],"quiz":[{"question":"string","options":["A...","B...","C...","D..."],"answer_index":0,"explanation":"string"}],"revision_plan":["string"]}',
    `Use exactly ${input.questionCount} multiple-choice quiz questions.`,
    'Questions must be answerable from the provided module excerpt.',
    input.losTitle ? `Prioritize this LOS: ${input.losTitle}` : 'Prioritize foundational LOS in this module.',
    `Module title: ${input.moduleTitle}`,
    `Module excerpt: ${input.moduleText}`,
  ].join('\n\n')

  return generateJsonWithModel('flash', prompt)
}