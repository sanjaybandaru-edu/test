import { Sparkles } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  content: string
  explanation: string
}

export function MnemonicBlock({ title, content, explanation }: Props) {
  return (
    <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-purple-600" />
        <span className="text-xs font-bold uppercase tracking-wide text-purple-700">Memory Aid</span>
      </div>
      {title && <h4 className="mb-1 font-semibold text-text-primary">{title}</h4>}
      <div className="mb-2 text-lg font-bold text-purple-800">
        <RichMarkdown content={content} />
      </div>
      {explanation && (
        <div className="text-sm text-text-secondary">
          <RichMarkdown content={explanation} />
        </div>
      )}
    </div>
  )
}
