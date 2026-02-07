import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PDFParse } from 'pdf-parse'

const ROOT = path.resolve(process.cwd(), 'public/CFA_L1_2025_Split_Modules_Master')
const OUTPUT_LOS = path.resolve(process.cwd(), 'src/data/officialLevel1Los.json')
const OUTPUT_MODULES = path.resolve(process.cwd(), 'server/data/moduleCatalog.json')

const VERBS = [
  'analyze',
  'apply',
  'calculate',
  'compare',
  'construct',
  'define',
  'demonstrate',
  'describe',
  'determine',
  'differentiate',
  'discuss',
  'distinguish',
  'evaluate',
  'explain',
  'formulate',
  'identify',
  'interpret',
  'justify',
  'recommend',
  'summarize',
  'use',
]

const SUBJECT_NAME_BY_FOLDER = {
  V1_Quant: 'Quantitative Methods',
  V2_Econ: 'Economics',
  V3_CI: 'Corporate Issuers',
  V4_FSA: 'Financial Statement Analysis',
  V5_Equity: 'Equity Investments',
  V6_FI: 'Fixed Income',
  V7_Deriv: 'Derivatives',
  V8_Alts: 'Alternative Investments',
  V9_PM: 'Portfolio Management',
  V10_Ethics: 'Ethics',
}

function normalizeLine(line) {
  return line
    .replace(/[•■]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function looksLikeSectionHeading(line) {
  if (line.length < 7 || line.length > 120) {
    return false
  }

  if (line.includes('Module Quiz')) {
    return true
  }

  return /^[A-Z0-9\s&(),\-.]+$/.test(line) && /[A-Z]{3,}/.test(line)
}

function extractOutcomesFromText(text) {
  const lines = text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((line) => {
      if (!line) {
        return false
      }

      if (line.startsWith('© CFA Institute')) {
        return false
      }

      if (/^--\s*\d+\s+of\s+\d+\s*--$/.test(line)) {
        return false
      }

      if (/^L\s+E\s+A\s+R\s+N\s+I\s+N\s+G/.test(line)) {
        return false
      }

      return true
    })

  const startIndex = lines.findIndex((line) => /learning outcomes/i.test(line))
  if (startIndex === -1) {
    return []
  }

  const candidateLines = []
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index]

    if (/^mastery/i.test(line) || /^the candidate should be able to/i.test(line)) {
      continue
    }

    if (/^introduction$/i.test(line) || /^learning module overview$/i.test(line)) {
      if (candidateLines.length > 0) {
        break
      }
      continue
    }

    if (looksLikeSectionHeading(line) && candidateLines.length > 0) {
      break
    }

    candidateLines.push(line)
  }

  const startPattern = new RegExp(`^(${VERBS.join('|')})\\b`, 'i')
  const outcomes = []
  let current = ''

  for (const line of candidateLines) {
    if (startPattern.test(line) && current) {
      if (/\b(and|or)$/.test(current.toLowerCase()) || /[,;:]$/.test(current)) {
        current = `${current} ${line}`
        continue
      }

      outcomes.push(current.trim())
      current = line
      continue
    }

    current = current ? `${current} ${line}` : line
  }

  if (current) {
    outcomes.push(current.trim())
  }

  return outcomes
    .map((outcome) => outcome.replace(/\s+/g, ' ').trim())
    .filter((outcome) => outcome.length > 12)
    .filter((outcome) => !/^learning module/i.test(outcome))
    .filter((outcome, index, all) => all.indexOf(outcome) === index)
}

function parseModuleFileName(fileName) {
  const match = /^Module(\d{2})_(.+)\.pdf$/.exec(fileName)
  if (!match) {
    return null
  }

  return {
    moduleNumber: Number.parseInt(match[1], 10),
    title: match[2].replaceAll('_', ' '),
  }
}

async function extractModuleOutcomes(pdfPath) {
  const parser = new PDFParse({ url: pathToFileURL(pdfPath).toString() })
  try {
    const textResult = await parser.getText({ first: 6 })
    return extractOutcomesFromText(textResult.text)
  } finally {
    await parser.destroy()
  }
}

async function discoverModules() {
  const folders = await fs.readdir(ROOT, { withFileTypes: true })
  const moduleEntries = []

  for (const folder of folders) {
    if (!folder.isDirectory()) {
      continue
    }

    const folderName = folder.name
    if (!folderName.startsWith('V')) {
      continue
    }

    const subjectName = SUBJECT_NAME_BY_FOLDER[folderName] ?? folderName
    const folderPath = path.join(ROOT, folderName)
    const files = await fs.readdir(folderPath, { withFileTypes: true })

    for (const file of files) {
      if (!file.isFile() || !file.name.endsWith('.pdf')) {
        continue
      }

      const parsed = parseModuleFileName(file.name)
      if (!parsed) {
        continue
      }

      const relativePdfPath = path.join('public', 'CFA_L1_2025_Split_Modules_Master', folderName, file.name)
      const absolutePdfPath = path.join(process.cwd(), relativePdfPath)

      moduleEntries.push({
        id: `${folderName}-M${String(parsed.moduleNumber).padStart(2, '0')}`,
        folderName,
        subjectName,
        moduleNumber: parsed.moduleNumber,
        moduleTitle: parsed.title,
        relativePdfPath,
        absolutePdfPath,
      })
    }
  }

  moduleEntries.sort((left, right) => {
    if (left.folderName !== right.folderName) {
      return left.folderName.localeCompare(right.folderName)
    }
    return left.moduleNumber - right.moduleNumber
  })

  return moduleEntries
}

async function main() {
  const modules = await discoverModules()
  const losRows = []
  const moduleCatalog = []

  for (const module of modules) {
    const outcomes = await extractModuleOutcomes(module.absolutePdfPath)

    moduleCatalog.push({
      id: module.id,
      folderName: module.folderName,
      subjectName: module.subjectName,
      moduleNumber: module.moduleNumber,
      moduleTitle: module.moduleTitle,
      relativePdfPath: module.relativePdfPath,
      outcomes,
    })

    for (const outcome of outcomes) {
      losRows.push({
        title: outcome,
        level: 'Level I',
        topic: module.subjectName,
        moduleId: module.id,
        moduleTitle: module.moduleTitle,
        sourcePdf: module.relativePdfPath,
        status: 'todo',
        notes: '',
      })
    }
  }

  await fs.writeFile(OUTPUT_MODULES, `${JSON.stringify(moduleCatalog, null, 2)}\n`)
  await fs.writeFile(OUTPUT_LOS, `${JSON.stringify(losRows, null, 2)}\n`)

  console.log(`Generated ${losRows.length} LOS entries from ${moduleCatalog.length} modules.`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
