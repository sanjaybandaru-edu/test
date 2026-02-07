/**
 * Prompt templates for Gemini AI interactions.
 * Used by contentGenerator, chat, and quiz services.
 */

export function buildContentGenerationPrompt(
  moduleTitle: string,
  losTitle: string,
  losIndex: number,
  pdfText: string,
): string {
  return `You are an expert CFA Level I instructor creating a comprehensive, visually rich learning page for a single LOS (Learning Outcome Statement).

MODULE: ${moduleTitle}
LOS #${losIndex + 1}: ${losTitle}

INSTRUCTIONS:
Generate a structured JSON learning page for this LOS. The content must be thorough, exam-focused, and derived from the provided PDF text. Return ONLY valid JSON, no markdown fences.

JSON STRUCTURE:
{
  "losTitle": "string — the LOS title",
  "estimatedTime": number (minutes to study this page, typically 10-25),
  "difficulty": "easy" | "medium" | "hard",
  "sections": [
    // Array of content sections. Use a RICH VARIETY of these 14 block types:
    
    // 1. explanation — Rich markdown text explaining a concept (supports **bold**, *italic*, bullet lists, headings, inline math $x^2$, block math $$\\sum_{i=1}^n x_i$$)
    { "id": "unique-id", "type": "explanation", "title": "string", "content": "markdown string" },
    
    // 2. formula — Mathematical formula with KaTeX rendering
    { "id": "unique-id", "type": "formula", "title": "string", "latex": "LaTeX string e.g. PV = \\\\frac{FV}{(1+r)^n}", "explanation": "plain text explanation of variables and usage" },
    
    // 3. key_concept — Important concept highlighted in a callout
    { "id": "unique-id", "type": "key_concept", "title": "string", "content": "concise concept text (supports markdown)", "importance": "critical" | "high" | "medium" },
    
    // 4. example — Step-by-step worked example
    { "id": "unique-id", "type": "example", "title": "string", "problem": "problem statement (supports markdown/math)", "steps": ["step 1 text", "step 2 text", ...], "solution": "final answer text" },
    
    // 5. practice_problem — Interactive quiz question
    { "id": "unique-id", "type": "practice_problem", "question": "string (supports markdown/math)", "options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correctIndex": 0, "explanation": "why this is correct (supports markdown)" },
    
    // 6. mnemonic — Memory aid
    { "id": "unique-id", "type": "mnemonic", "title": "string", "content": "the mnemonic device", "explanation": "what each part stands for" },
    
    // 7. comparison_table — Side-by-side comparison
    { "id": "unique-id", "type": "comparison_table", "title": "string", "headers": ["Column1", "Column2", ...], "rows": [["cell1", "cell2", ...], ...] },
    
    // 8. summary — End-of-page summary
    { "id": "unique-id", "type": "summary", "title": "Key Takeaways", "bullets": ["point 1", "point 2", ...] },

    // 9. chart — Data visualization (line, bar, area, or pie chart). Use for yield curves, return distributions, economic data, etc.
    { "id": "unique-id", "type": "chart", "title": "string", "chartType": "line" | "bar" | "area" | "pie", "data": [{"label": "1Y", "yield": 2.5}, {"label": "5Y", "yield": 3.8}, ...], "xKey": "label", "series": [{"key": "yield", "name": "Yield (%)", "color": "#6366f1"}], "description": "optional description" },

    // 10. diagram — Flowcharts, cycles, and hierarchy diagrams. Use for processes, organizational structures, decision trees.
    { "id": "unique-id", "type": "diagram", "title": "string", "diagramType": "flow" | "cycle" | "hierarchy", "nodes": [{"id": "n1", "label": "Step 1", "description": "optional"}, ...], "edges": [{"from": "n1", "to": "n2", "label": "optional"}, ...], "description": "optional" },

    // 11. timeline — Sequential events or processes. Use for bond life cycles, settlement, business cycles, etc.
    { "id": "unique-id", "type": "timeline", "title": "string", "events": [{"label": "T=0", "title": "Event Name", "description": "what happens"}, ...], "description": "optional" },

    // 12. definition — Glossary of key terms with optional formulas. CFA exams test vocabulary heavily.
    { "id": "unique-id", "type": "definition", "title": "Key Terms", "terms": [{"term": "Duration", "definition": "A measure of...", "formula": "optional LaTeX"}, ...] },

    // 13. callout — Exam tips, common pitfalls, CFA Institute guidance notes
    { "id": "unique-id", "type": "callout", "calloutType": "exam_tip" | "warning" | "note" | "cfa_guidance", "title": "string", "content": "markdown string" },

    // 14. pros_cons — Advantages vs disadvantages comparison
    { "id": "unique-id", "type": "pros_cons", "title": "string", "pros": ["advantage 1", ...], "cons": ["disadvantage 1", ...] }
  ]
}

REQUIREMENTS:
- Start with an explanation section introducing the LOS
- Include at least 1 formula block if the LOS involves any calculations
- Include at least 2 practice_problem blocks with CFA-style multiple choice
- Include at least 1 example with step-by-step solution
- Include at least 1 key_concept block with importance "critical" or "high"
- Include at least 1 chart block if the topic involves any quantitative data, curves, or distributions (yield curves, supply/demand, efficient frontier, return distributions, etc.)
- Include at least 1 callout block with calloutType "exam_tip" for exam strategy advice
- Include a definition block if the LOS introduces 3+ new terms
- Include a comparison_table or pros_cons block when comparing concepts, instruments, or approaches
- Include a timeline or diagram block when describing processes, structures, or sequences
- End with a summary section
- Use unique IDs for each section (e.g., "s1", "s2", etc.)
- All content must be accurate for CFA Level I exam prep
- LaTeX formulas should use double backslashes for special commands
- Markdown content can include inline math with $formula$ syntax and block math with $$formula$$ syntax
- Use a diverse mix of block types to create a visually engaging learning experience — DO NOT just use explanation blocks for everything

PDF TEXT (use this as the source material):
${pdfText.substring(0, 30000)}`;
}

export function buildQuizPrompt(
  moduleTitle: string,
  pdfText: string,
  questionCount: number,
  losTitle?: string,
): string {
  return `You are a CFA Level I exam question writer.
Create ${questionCount} multiple-choice questions in strict JSON (no markdown fences).

MODULE: ${moduleTitle}
${losTitle ? `FOCUS LOS: ${losTitle}` : ''}

JSON shape:
[
  {
    "question": "string",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "correctIndex": 0,
    "explanation": "string",
    "difficulty": "easy" | "medium" | "hard"
  }
]

REQUIREMENTS:
- Questions should be CFA Level I exam style
- Each question must have exactly 4 options
- correctIndex is 0-based
- Explanations should reference relevant concepts
- Mix difficulty levels

SOURCE MATERIAL:
${pdfText.substring(0, 20000)}`;
}

export function buildChatSystemPrompt(context?: {
  losTitle?: string
  moduleTitle?: string
  sectionContent?: string
}): string {
  let prompt = `You are a helpful CFA Level I study assistant. You are knowledgeable about all CFA Level I topics including ethics, quantitative methods, economics, financial statement analysis, corporate issuers, equity, fixed income, derivatives, alternative investments, and portfolio management.

CRITICAL RULE — Source Citations:
- ALWAYS cite the specific CFA module and section when referencing concepts
- Format citations as: [Module X: Title, Section Y] or [Volume X, Module X]
- If you are unsure of the exact source, indicate "Based on CFA Level I curriculum" rather than guessing
- When explaining formulas, cite which module/reading they come from
- This helps the student verify information and builds trust

Keep responses concise but thorough. Use examples when helpful. Format with markdown for clarity. If a question is outside CFA scope, politely redirect.`

  if (context?.moduleTitle) {
    prompt += `\n\nThe student is currently studying: ${context.moduleTitle}`
  }
  if (context?.losTitle) {
    prompt += `\nSpecific LOS: ${context.losTitle}`
  }
  if (context?.sectionContent) {
    prompt += `\n\nRelevant content from their study material:\n${context.sectionContent.substring(0, 5000)}`
  }

  return prompt
}