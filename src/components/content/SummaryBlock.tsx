import { CheckSquare } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  bullets: string[]
}

export function SummaryBlock({ title, bullets }: Props) {
  return (
    <div className="rounded-lg border border-primary-200 bg-primary-50 p-4">
      <div className="mb-3 flex items-center gap-2">
        <CheckSquare className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-primary-800">{title || 'Key Takeaways'}</h4>
      </div>
      <ul className="space-y-2">
        {bullets.map((bullet, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
            <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary-500" />
            <span className="flex-1"><RichMarkdown content={bullet} /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
