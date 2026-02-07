import { useMemo } from 'react'
import { Card } from '@/components/common/Card'
import { Calculator } from 'lucide-react'
import katex from 'katex'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  latex: string
  explanation: string
}

export function FormulaBlock({ title, latex, explanation }: Props) {
  const renderedLatex = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: true,
        throwOnError: false,
        trust: true,
      })
    } catch {
      return null
    }
  }, [latex])

  return (
    <Card className="border-l-4 border-l-accent-500 bg-accent-50/30">
      <div className="flex items-start gap-3">
        <Calculator className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-600" />
        <div className="min-w-0 flex-1 space-y-2">
          {title && <h4 className="font-semibold text-text-primary">{title}</h4>}
          <div className="overflow-x-auto rounded-lg bg-surface p-4 text-center">
            {renderedLatex ? (
              <div dangerouslySetInnerHTML={{ __html: renderedLatex }} />
            ) : (
              <code className="font-mono text-sm text-text-primary">{latex}</code>
            )}
          </div>
          {explanation && <RichMarkdown content={explanation} className="text-sm" />}
        </div>
      </div>
    </Card>
  )
}