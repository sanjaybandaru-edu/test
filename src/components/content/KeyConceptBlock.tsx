import { Lightbulb, AlertTriangle, Info } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  content: string
  importance: 'critical' | 'high' | 'medium'
}

const STYLES = {
  critical: {
    bg: 'bg-red-50',
    border: 'border-red-300',
    icon: AlertTriangle,
    iconColor: 'text-red-600',
    label: 'Critical Concept',
    labelColor: 'text-red-700',
  },
  high: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    icon: Lightbulb,
    iconColor: 'text-amber-600',
    label: 'Key Concept',
    labelColor: 'text-amber-700',
  },
  medium: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    icon: Info,
    iconColor: 'text-blue-600',
    label: 'Concept',
    labelColor: 'text-blue-700',
  },
}

export function KeyConceptBlock({ title, content, importance }: Props) {
  const style = STYLES[importance] ?? STYLES.medium
  const Icon = style.icon

  return (
    <div className={`rounded-lg border ${style.border} ${style.bg} p-4`}>
      <div className="mb-2 flex items-center gap-2">
        <Icon className={`h-5 w-5 ${style.iconColor}`} />
        <span className={`text-xs font-bold uppercase tracking-wide ${style.labelColor}`}>
          {style.label}
        </span>
      </div>
      {title && <h4 className="mb-1 font-semibold text-text-primary">{title}</h4>}
      <RichMarkdown content={content} className="text-sm leading-relaxed" />
    </div>
  )
}