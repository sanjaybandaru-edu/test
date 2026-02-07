import { db } from '../db'
import { getModuleById, getFullModuleText, extractLosContext } from '../catalog'
import { generateJsonWithModel } from '../gemini'
import { buildContentGenerationPrompt } from '../prompts'

interface ContentPageResult {
  losTitle: string
  estimatedTime: number
  difficulty: string
  sections: unknown[]
}

/**
 * Get the generation status for a module.
 */
export async function getModuleGenerationStatus(moduleId: string) {
  let record = await db.moduleGeneration.findUnique({
    where: { id: moduleId },
  })

  if (!record) {
    record = await db.moduleGeneration.create({
      data: { id: moduleId, status: 'not_generated' },
    })
  }

  return record
}

/**
 * Get all generated LOS pages for a module.
 */
export async function getModulePages(moduleId: string) {
  return db.generatedLosPage.findMany({
    where: { moduleId },
    orderBy: { losIndex: 'asc' },
    select: {
      id: true,
      moduleId: true,
      losIndex: true,
      losTitle: true,
      estimatedTime: true,
      difficulty: true,
      createdAt: true,
    },
  })
}

/**
 * Get a single LOS page with full content.
 */
export async function getLosPage(pageId: string) {
  return db.generatedLosPage.findUnique({
    where: { id: pageId },
  })
}

/**
 * Trigger content generation for a module.
 * Runs in the background — updates ModuleGeneration status as it progresses.
 */
export async function triggerModuleGeneration(moduleId: string): Promise<void> {
  const moduleEntry = await getModuleById(moduleId)
  if (!moduleEntry) {
    throw new Error(`Module not found: ${moduleId}`)
  }

  // Mark as generating
  await db.moduleGeneration.upsert({
    where: { id: moduleId },
    create: { id: moduleId, status: 'generating' },
    update: { status: 'generating', errorMessage: null },
  })

  // Fire and forget — don't await
  generateModuleContent(moduleId, moduleEntry.moduleTitle, moduleEntry.outcomes).catch(
    async (err) => {
      console.error(`Content generation failed for ${moduleId}:`, err)
      await db.moduleGeneration.update({
        where: { id: moduleId },
        data: {
          status: 'error',
          errorMessage: err instanceof Error ? err.message : 'Unknown error',
        },
      })
    },
  )
}

/**
 * Internal: Generate content for all LOS outcomes of a module.
 */
async function generateModuleContent(
  moduleId: string,
  moduleTitle: string,
  outcomes: string[],
): Promise<void> {
  console.log(`\n[CONTENT-GEN] ✓ Starting generation for module: ${moduleId}`)
  console.log(`[CONTENT-GEN] Module title: ${moduleTitle}`)
  console.log(`[CONTENT-GEN] Total LOS outcomes to generate: ${outcomes.length}`)
  
  // Extract FULL PDF text (all pages, cached after first call)
  const fullPdfText = await getFullModuleText(moduleId)
  if (!fullPdfText) {
    throw new Error(`Could not extract PDF text for module ${moduleId}`)
  }
  console.log(`[CONTENT-GEN] ✓ Full PDF text extracted: ${fullPdfText.length} characters`)

  let successCount = 0

  for (let i = 0; i < outcomes.length; i++) {
    const losTitle = outcomes[i]
    console.log(`\n[CONTENT-GEN] Processing LOS ${i + 1}/${outcomes.length}: "${losTitle}"`)

    // Skip if already generated
    const existing = await db.generatedLosPage.findUnique({
      where: { moduleId_losIndex: { moduleId, losIndex: i } },
    })
    if (existing) {
      console.log(`[CONTENT-GEN] → Already generated, skipping`)
      successCount++
      continue
    }

    try {
      // Extract LOS-specific context from the full PDF
      console.log(`[CONTENT-GEN] → Extracting LOS-specific context from full PDF...`)
      const losContext = extractLosContext(fullPdfText, losTitle, i, outcomes.length, 50000)
      console.log(`[CONTENT-GEN] → LOS-specific context: ${losContext.length} characters`)
      
      console.log(`[CONTENT-GEN] → Building AI prompt...`)
      const prompt = buildContentGenerationPrompt(moduleTitle, losTitle, i, losContext)
      console.log(`[CONTENT-GEN] → Prompt length: ${prompt.length} characters`)
      
      console.log(`[CONTENT-GEN] → Calling Gemini API (model: gemini-2.5-pro, maxTokens: 65536)...`)
      const result = await generateJsonWithModel<ContentPageResult>('pro', prompt, {
        temperature: 0.3,
        maxTokens: 65536,
      })
      
      console.log(`[CONTENT-GEN] → ✓ AI response received`)
      console.log(`[CONTENT-GEN] → Result keys:`, Object.keys(result))
      console.log(`[CONTENT-GEN] → Sections count:`, Array.isArray(result.sections) ? result.sections.length : 'N/A')
      console.log(`[CONTENT-GEN] → Difficulty: ${result.difficulty}, Estimated time: ${result.estimatedTime}min`)

      await db.generatedLosPage.create({
        data: {
          moduleId,
          losIndex: i,
          losTitle: result.losTitle || losTitle,
          content: JSON.parse(JSON.stringify(result)),
          estimatedTime: result.estimatedTime || 15,
          difficulty: result.difficulty || 'medium',
        },
      })
      
      console.log(`[CONTENT-GEN] → ✓ Saved to database`)
      successCount++
    } catch (err) {
      console.error(`[CONTENT-GEN] ✗ Failed to generate LOS page ${i} for ${moduleId}:`)
      console.error(`[CONTENT-GEN]   Error:`, err instanceof Error ? err.message : String(err))
      // Continue with remaining LOS — don't fail the whole module
    }
  }

  // Update module generation status
  console.log(`\n[CONTENT-GEN] ✓ Generation complete: ${successCount}/${outcomes.length} LOS generated`)
  await db.moduleGeneration.update({
    where: { id: moduleId },
    data: {
      status: successCount === outcomes.length ? 'generated' : 'partial',
      pageCount: successCount,
      generatedAt: new Date(),
    },
  })
}
