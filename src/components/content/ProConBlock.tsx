import { Card } from '@/components/common/Card'
import { ThumbsUp, ThumbsDown, Scale } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  pros: string[]
  cons: string[]
}

export function ProConBlock({ title, pros, cons }: Props) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <Scale className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-text-primary">{title}</h4>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Pros / Advantages */}
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <ThumbsUp className="h-4 w-4 text-emerald-600" />
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-700">
              Advantages
            </span>
          </div>
          <ul className="space-y-2">
            {pros.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-500" />
                <span className="flex-1"><RichMarkdown content={item} /></span>
              </li>
            ))}
          </ul>
        </div>

        {/* Cons / Disadvantages */}
        <div className="rounded-lg border border-red-200 bg-red-50/50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <ThumbsDown className="h-4 w-4 text-red-600" />
            <span className="text-xs font-bold uppercase tracking-wide text-red-700">
              Disadvantages
            </span>
          </div>
          <ul className="space-y-2">
            {cons.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-500" />
                <span className="flex-1"><RichMarkdown content={item} /></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}