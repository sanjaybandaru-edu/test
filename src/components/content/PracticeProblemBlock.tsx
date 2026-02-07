import { useState } from 'react'
import { Card } from '@/components/common/Card'
import { Brain, Check, X } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export function PracticeProblemBlock({ question, options, correctIndex, explanation }: Props) {
  const [selected, setSelected] = useState<number | null>(null)
  const answered = selected !== null
  const isCorrect = selected === correctIndex

  return (
    <Card className="border-l-4 border-l-purple-500">
      <div className="mb-3 flex items-center gap-2">
        <Brain className="h-5 w-5 text-purple-600" />
        <span className="text-xs font-bold uppercase tracking-wide text-purple-700">Practice Problem</span>
      </div>

      <div className="mb-4">
        <RichMarkdown content={question} className="text-sm font-medium" />
      </div>

      <div className="space-y-2">
        {options.map((option, idx) => {
          let optionStyle = 'border-border hover:border-primary-400 hover:bg-primary-50/30 cursor-pointer'
          if (answered) {
            if (idx === correctIndex) {
              optionStyle = 'border-emerald-400 bg-emerald-50'
            } else if (idx === selected) {
              optionStyle = 'border-red-400 bg-red-50'
            } else {
              optionStyle = 'border-border opacity-60'
            }
          }

          return (
            <button
              key={idx}
              onClick={() => !answered && setSelected(idx)}
              disabled={answered}
              className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${optionStyle}`}
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="flex-1 text-text-primary"><RichMarkdown content={option.replace(/^[A-D]\.\s*/, '')} /></span>
              {answered && idx === correctIndex && <Check className="h-4 w-4 text-emerald-600" />}
              {answered && idx === selected && idx !== correctIndex && <X className="h-4 w-4 text-red-600" />}
            </button>
          )
        })}
      </div>

      {answered && (
        <div className={`mt-3 rounded-lg p-3 ${isCorrect ? 'border border-emerald-200 bg-emerald-50' : 'border border-amber-200 bg-amber-50'}`}>
          <p className={`text-sm font-semibold ${isCorrect ? 'text-emerald-800' : 'text-amber-800'}`}>
            {isCorrect ? '✓ Correct!' : '✗ Incorrect'}
          </p>
          <div className="mt-1">
            <RichMarkdown content={explanation} className="text-sm" />
          </div>
        </div>
      )}
    </Card>
  )
}