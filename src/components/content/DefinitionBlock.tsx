import { useMemo } from 'react'
import { BookOpen } from 'lucide-react'
import { Card } from '@/components/common/Card'
import { RichMarkdown } from './RichMarkdown'
import katex from 'katex'

interface TermDef {
  term: string
  definition: string
  formula?: string
}

interface Props {
  title: string
  terms: TermDef[]
}

export function DefinitionBlock({ title, terms }: Props) {
  return (
    <Card className="border-l-4 border-l-blue-500">
      <div className="mb-3 flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-blue-600" />
        <h4 className="font-semibold text-text-primary">{title || 'Key Terms'}</h4>
      </div>
      <dl className="space-y-3">
        {terms.map((item, idx) => (
          <TermItem key={idx} term={item.term} definition={item.definition} formula={item.formula} />
        ))}
      </dl>
    </Card>
  )
}

function TermItem({ term, definition, formula }: TermDef) {
  const renderedFormula = useMemo(() => {
    if (!formula) return null
    try {
      return katex.renderToString(formula, {
        displayMode: false,
        throwOnError: false,
      })
    } catch {
      return null
    }
  }, [formula])

  return (
    <div className="rounded-lg bg-blue-50/50 px-4 py-3">
      <dt className="text-sm font-bold text-blue-900">{term}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-text-secondary"><RichMarkdown content={definition} /></dd>
      {renderedFormula && (
        <dd className="mt-2 overflow-x-auto">
          <span
            className="inline-block rounded bg-white px-2 py-1 text-sm"
            dangerouslySetInnerHTML={{ __html: renderedFormula }}
          />
        </dd>
      )}
    </div>
  )
}