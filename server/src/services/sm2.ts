/**
 * SM-2 Spaced Repetition Algorithm
 * Given a quality rating (0-5), update interval, ease factor, and repetitions.
 */
export interface SM2Input {
  quality: number // 0-5 (0=complete blackout, 5=perfect)
  repetitions: number
  interval: number // days
  easeFactor: number
}

export interface SM2Output {
  repetitions: number
  interval: number // days
  easeFactor: number
  nextReviewAt: Date
}

export function calculateSM2(input: SM2Input): SM2Output {
  const { quality, repetitions, interval, easeFactor } = input

  let newRepetitions: number
  let newInterval: number
  let newEaseFactor: number

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0) {
      newInterval = 1
    } else if (repetitions === 1) {
      newInterval = 6
    } else {
      newInterval = Math.round(interval * easeFactor)
    }
    newRepetitions = repetitions + 1
  } else {
    // Incorrect — reset
    newRepetitions = 0
    newInterval = 1
  }

  // Update ease factor
  newEaseFactor =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  if (newEaseFactor < 1.3) newEaseFactor = 1.3

  // Calculate next review date
  const nextReviewAt = new Date()
  nextReviewAt.setDate(nextReviewAt.getDate() + newInterval)

  return {
    repetitions: newRepetitions,
    interval: newInterval,
    easeFactor: newEaseFactor,
    nextReviewAt,
  }
}

/**
 * Map confidence level (1-5) to SM-2 quality (0-5)
 */
export function confidenceToQuality(confidence: number): number {
  // 1 → 1, 2 → 2, 3 → 3, 4 → 4, 5 → 5
  return Math.max(0, Math.min(5, confidence))
}