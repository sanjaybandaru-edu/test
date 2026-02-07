import { useState } from 'react'
import { Card } from '@/components/common/Card'
import { ChevronDown, ChevronUp, FlaskConical } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  problem: string
  steps: string[]
  solution: string
}

export function ExampleBlock({ title, problem, steps, solution }: Props) {
  const [showSolution, setShowSolution] = useState(false)

  return (
    <Card className="border-l-4 border-l-emerald-500">
      <div className="mb-3 flex items-center gap-2">
        <FlaskConical className="h-5 w-5 text-emerald-600" />
        <h4 className="font-semibold text-text-primary">{title || 'Worked Example'}</h4>
      </div>

      <div className="mb-3 rounded-lg bg-surface-tertiary p-3">
        <RichMarkdown content={problem} className="text-sm font-medium" />
      </div>

      <button
        onClick={() => setShowSolution(!showSolution)}
        className="mb-2 flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700"
      >
        {showSolution ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {showSolution ? 'Hide Solution' : 'Show Solution'}
      </button>

      {showSolution && (
        <div className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5">
            {steps.map((step, idx) => (
              <li key={idx} className="text-sm text-text-secondary">
                <RichMarkdown content={step} />
              </li>
            ))}
          </ol>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <RichMarkdown content={`**Answer:** ${solution}`} className="text-sm font-semibold text-emerald-800" />
          </div>
        </div>
      )}
    </Card>
  )
}