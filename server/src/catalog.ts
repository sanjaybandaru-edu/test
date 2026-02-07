import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PDFParse } from 'pdf-parse'

export interface ModuleCatalogEntry {
  id: string
  folderName: string
  subjectName: string
  moduleNumber: number
  moduleTitle: string
  relativePdfPath: string
  outcomes: string[]
}

const catalogPath = path.resolve(process.cwd(), 'server/data/moduleCatalog.json')
const textCache = new Map<string, string>()
const fullTextCache = new Map<string, string>()
let cachedCatalog: ModuleCatalogEntry[] | null = null

export async function getModuleCatalog(): Promise<ModuleCatalogEntry[]> {
  if (cachedCatalog) {
    return cachedCatalog
  }

  const raw = await fs.readFile(catalogPath, 'utf8')
  const parsed = JSON.parse(raw) as ModuleCatalogEntry[]
  cachedCatalog = parsed
  return parsed
}

export async function getModuleById(moduleId: string): Promise<ModuleCatalogEntry | null> {
  const catalog = await getModuleCatalog()
  return catalog.find((entry) => entry.id === moduleId) ?? null
}

function cleanupModuleText(text: string): string {
  return text
    .replace(/© CFA Institute\. For candidate use only\. Not for distribution\./g, ' ')
    .replace(/--\s*\d+\s+of\s+\d+\s*--/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function getModuleTextSnippet(moduleId: string, maxChars = 16000): Promise<string | null> {
  const cacheKey = `${moduleId}:${maxChars}`
  if (textCache.has(cacheKey)) {
    return textCache.get(cacheKey) ?? null
  }

  const moduleEntry = await getModuleById(moduleId)
  if (!moduleEntry) {
    return null
  }

  const absolutePdfPath = path.resolve(process.cwd(), moduleEntry.relativePdfPath)
  const parser = new PDFParse({ url: pathToFileURL(absolutePdfPath).toString() })

  try {
    const textResult = await parser.getText({ first: 20 })
    const cleaned = cleanupModuleText(textResult.text).slice(0, maxChars)
    textCache.set(cacheKey, cleaned)
    return cleaned
  } finally {
    await parser.destroy()
  }
}

/**
 * Extract the FULL text of a module PDF (all pages, no truncation).
 * Result is cached after first extraction.
 */
export async function getFullModuleText(moduleId: string): Promise<string | null> {
  if (fullTextCache.has(moduleId)) {
    return fullTextCache.get(moduleId) ?? null
  }

  const moduleEntry = await getModuleById(moduleId)
  if (!moduleEntry) {
    return null
  }

  const absolutePdfPath = path.resolve(process.cwd(), moduleEntry.relativePdfPath)
  const parser = new PDFParse({ url: pathToFileURL(absolutePdfPath).toString() })

  try {
    // Extract ALL pages (pass a very high page count)
    const textResult = await parser.getText({ first: 500 })
    const cleaned = cleanupModuleText(textResult.text)
    fullTextCache.set(moduleId, cleaned)
    console.log(`[CATALOG] ✓ Full text extracted for ${moduleId}: ${cleaned.length} characters`)
    return cleaned
  } finally {
    await parser.destroy()
  }
}

/**
 * Extract LOS-specific context from the full PDF text.
 * 
 * Strategy:
 * 1. Search for the LOS title (or key phrases from it) in the full text
 * 2. Extract a generous window around the match (contextChars/2 before + contextChars/2 after)
 * 3. If no match found, use positional estimation based on LOS index
 * 4. Always include the module introduction (first 2000 chars) for context
 * 
 * This ensures each LOS gets its specific PDF content rather than a generic snippet.
 */
export function extractLosContext(
  fullText: string,
  losTitle: string,
  losIndex: number,
  totalLosCount: number,
  contextChars: number = 50000,
): string {
  const introChars = 2000
  const intro = fullText.slice(0, introChars)
  const remainingBudget = contextChars - introChars
  
  // Generate search terms from the LOS title
  const searchTerms = generateSearchTerms(losTitle)
  
  console.log(`[CATALOG] Searching for LOS context: "${losTitle.substring(0, 60)}..."`)
  console.log(`[CATALOG] Search terms: ${searchTerms.slice(0, 3).join(', ')}...`)
  
  // Try to find the best match position in the full text
  let bestMatchPos = -1
  let bestMatchTerm = ''
  
  for (const term of searchTerms) {
    const pos = fullText.toLowerCase().indexOf(term.toLowerCase())
    if (pos !== -1 && (bestMatchPos === -1 || pos < bestMatchPos)) {
      bestMatchPos = pos
      bestMatchTerm = term
    }
  }
  
  let contextStart: number
  let contextEnd: number
  
  if (bestMatchPos !== -1) {
    // Found a match — extract context window around it
    const halfWindow = Math.floor(remainingBudget / 2)
    contextStart = Math.max(introChars, bestMatchPos - halfWindow)
    contextEnd = Math.min(fullText.length, bestMatchPos + halfWindow)
    console.log(`[CATALOG] ✓ Found LOS match at position ${bestMatchPos} using term: "${bestMatchTerm}"`)
  } else {
    // No direct match — use positional estimation
    // Divide the PDF evenly among LOS outcomes
    const textAfterIntro = fullText.length - introChars
    const chunkSize = Math.floor(textAfterIntro / totalLosCount)
    contextStart = introChars + (losIndex * chunkSize)
    contextEnd = Math.min(fullText.length, contextStart + remainingBudget)
    
    // Ensure we don't go past the end
    if (contextEnd > fullText.length) {
      contextEnd = fullText.length
      contextStart = Math.max(introChars, contextEnd - remainingBudget)
    }
    console.log(`[CATALOG] → No keyword match. Using positional estimate: chars ${contextStart}-${contextEnd}`)
  }
  
  const losContext = fullText.slice(contextStart, contextEnd)
  const combined = `[MODULE INTRODUCTION]\n${intro}\n\n[LOS-SPECIFIC CONTENT]\n${losContext}`
  
  console.log(`[CATALOG] → Context: intro(${introChars}) + specific(${losContext.length}) = ${combined.length} chars total`)
  
  return combined
}

/**
 * Generate search terms from a LOS title for fuzzy matching.
 * Extracts meaningful phrases and keywords.
 */
function generateSearchTerms(losTitle: string): string[] {
  const terms: string[] = []
  
  // Full title (minus common LOS prefixes)
  const cleanTitle = losTitle
    .replace(/^(describe|explain|calculate|compare|distinguish|identify|define|discuss|determine|evaluate|interpret|demonstrate|contrast|analyze|assess)\s+/i, '')
    .trim()
  
  terms.push(cleanTitle)
  
  // Extract noun phrases (2-4 word combinations)
  const words = cleanTitle.split(/\s+/).filter(w => w.length > 3)
  for (let i = 0; i < words.length - 1; i++) {
    terms.push(words.slice(i, i + 2).join(' '))
    if (i < words.length - 2) {
      terms.push(words.slice(i, i + 3).join(' '))
    }
  }
  
  // Individual significant words (5+ chars, not common words)
  const stopWords = new Set(['about', 'above', 'after', 'again', 'between', 'could', 'during', 'would', 'should', 'their', 'there', 'these', 'those', 'under', 'which', 'while', 'other'])
  for (const word of words) {
    if (word.length >= 5 && !stopWords.has(word.toLowerCase())) {
      terms.push(word)
    }
  }
  
  return terms
}

export function toWebPdfPath(relativePdfPath: string): string {
  return `/${relativePdfPath.replace(/^public\//, '')}`
}
