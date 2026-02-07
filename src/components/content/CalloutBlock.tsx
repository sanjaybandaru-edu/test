import { AlertCircle, Target, BookMarked, Shield } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  content: string
  calloutType: 'exam_tip' | 'warning' | 'note' | 'cfa_guidance'
}

const STYLES = {
  exam_tip: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    icon: Target,
    iconColor: 'text-emerald-600',
    label: 'Exam Tip',
    labelColor: 'text-emerald-700',
    iconBg: 'bg-emerald-100',
  },
  warning: {
    bg: 'bg-red-50',
    border: 'border-red-300',
    icon: AlertCircle,
    iconColor: 'text-red-600',
    label: 'Common Pitfall',
    labelColor: 'text-red-700',
    iconBg: 'bg-red-100',
  },
  note: {
    bg: 'bg-sky-50',
    border: 'border-sky-300',
    icon: BookMarked,
    iconColor: 'text-sky-600',
    label: 'Note',
    labelColor: 'text-sky-700',
    iconBg: 'bg-sky-100',
  },
  cfa_guidance: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    icon: Shield,
    iconColor: 'text-amber-600',
    label: 'CFA Institute Guidance',
    labelColor: 'text-amber-700',
    iconBg: 'bg-amber-100',
  },
}

export function CalloutBlock({ title, content, calloutType }: Props) {
  const style = STYLES[calloutType] ?? STYLES.note
  const Icon = style.icon

  return (
    <div className={`rounded-lg border ${style.border} ${style.bg} p-4`}>
      <div className="flex items-start gap-3">
        <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}>
          <Icon className={`h-4 w-4 ${style.iconColor}`} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <span className={`text-xs font-bold uppercase tracking-wide ${style.labelColor}`}>
              {style.label}
            </span>
          </div>
          {title && <h4 className="mb-1 text-sm font-semibold text-text-primary">{title}</h4>}
          <RichMarkdown content={content} className="text-sm" />
        </div>
      </div>
    </div>
  )
}