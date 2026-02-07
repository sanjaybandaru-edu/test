import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  GripVertical,
  ChevronRight,
  BookOpen,
  Clock,
  Star,
  ExternalLink,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LosItem, Status } from '@/types'
import { SUBJECT_CHART_COLORS } from '@/config/constants'

const STATUS_ORDER: Status[] = ['todo', 'in_progress', 'review', 'mastered']
const CONFIDENCE_LABELS = ['', 'Low', 'Basic', 'Good', 'Strong', 'Mastery']

interface KanbanCardProps {
  item: LosItem
  onAdvance: (item: LosItem) => void
  onCardClick: (item: LosItem) => void
  isDragOverlay?: boolean
}

export function KanbanCard({ item, onAdvance, onCardClick, isDragOverlay }: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: isDragOverlay })

  const isLast = item.status === STATUS_ORDER[STATUS_ORDER.length - 1]
  const subjectColor = SUBJECT_CHART_COLORS[item.topic] ?? '#6366f1'

  const confidenceMatch = item.notes?.match(/confidence:(\d)/)
  const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 0

  const nowMs = new Date().getTime()
  const daysSinceUpdate = item.updatedAt
    ? Math.floor((nowMs - new Date(item.updatedAt).getTime()) / 86400000)
    : null

  const statusIdx = STATUS_ORDER.indexOf(item.status)
  const progressPercent = ((statusIdx + 1) / STATUS_ORDER.length) * 100

  // Due soon check (within 3 days)
  const dueSoonDays = item.targetDate
    ? Math.ceil((new Date(`${item.targetDate}T23:59:59`).getTime() - nowMs) / 86400000)
    : null
  const isDueSoon = dueSoonDays !== null && dueSoonDays >= 0 && dueSoonDays <= 3 && item.status !== 'mastered'
  const isOverdue = dueSoonDays !== null && dueSoonDays < 0 && item.status !== 'mastered'

  // Use CSS transform from dnd-kit directly (no framer-motion layout)
  const style: React.CSSProperties = isDragOverlay
    ? {
        transform: 'rotate(2deg) scale(1.03)',
        boxShadow: '0 20px 40px rgba(0,0,0,0.15), 0 0 0 2px var(--color-primary-400)',
        zIndex: 999,
        cursor: 'grabbing',
      }
    : {
        transform: CSS.Transform.toString(transform),
        transition: transition ?? 'transform 200ms ease',
        opacity: isDragging ? 0.3 : 1,
        cursor: isDragging ? 'grabbing' : undefined,
      }

  return (
    <article
      ref={!isDragOverlay ? setNodeRef : undefined}
      style={style}
      className={`group relative rounded-xl border bg-surface shadow-sm transition-shadow duration-150 ${
        isDragging
          ? 'border-primary-300'
          : isOverdue
            ? 'border-red-300 ring-1 ring-red-200/50 hover:shadow-md'
            : isDueSoon
              ? 'border-amber-300 ring-1 ring-amber-200/50 hover:shadow-md'
              : 'hover:shadow-md hover:border-primary-200'
      }`}
    >
      {/* Subject color accent bar */}
      <div
        className="absolute left-0 top-3 bottom-3 w-1 rounded-full"
        style={{ backgroundColor: subjectColor }}
      />

      <div className="p-3 pl-4">
        {/* Top row: grip + title + link */}
        <div className="flex items-start justify-between gap-1">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <button
              className="mt-0.5 flex-shrink-0 cursor-grab rounded p-0.5 text-text-muted/50 hover:bg-surface-tertiary hover:text-text-secondary active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity touch-none"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-0 flex-1">
              <button
                onClick={() => onCardClick(item)}
                className="text-left text-[13px] font-semibold leading-snug text-text-primary hover:text-primary-600 transition-colors line-clamp-2"
              >
                {item.title}
              </button>
            </div>
          </div>

          <Link
            to={`/module/${item.moduleId}`}
            className="flex-shrink-0 rounded-md p-1 text-text-muted/40 hover:bg-surface-tertiary hover:text-primary-600 transition-all opacity-0 group-hover:opacity-100"
            title="Open module"
          >
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

        {/* Subject pill */}
        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
          <span
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium"
            style={{
              backgroundColor: subjectColor + '15',
              color: subjectColor,
            }}
          >
            <BookOpen className="h-2.5 w-2.5" />
            {item.topic.length > 20 ? item.topic.slice(0, 20) + '…' : item.topic}
          </span>

          {item.targetDate && (
            <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${
              isOverdue ? 'text-red-600' : isDueSoon ? 'text-amber-600' : 'text-text-muted'
            }`}>
              <Clock className="h-2.5 w-2.5" />
              {isOverdue
                ? `${Math.abs(dueSoonDays!)}d overdue`
                : isDueSoon
                  ? dueSoonDays === 0 ? 'Due today' : `${dueSoonDays}d left`
                  : new Date(`${item.targetDate}T00:00:00`).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })
              }
            </span>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-surface-tertiary">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ backgroundColor: subjectColor, width: `${progressPercent}%` }}
          />
        </div>

        {/* Bottom row: confidence + days + advance */}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {confidence > 0 && (
              <div className="flex items-center gap-0.5" title={`Confidence: ${CONFIDENCE_LABELS[confidence]}`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-2.5 w-2.5 ${
                      s <= confidence
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                ))}
              </div>
            )}
            {daysSinceUpdate !== null && daysSinceUpdate > 0 && (
              <span className={`text-[10px] ${daysSinceUpdate > 7 ? 'text-amber-500' : 'text-text-muted'}`}>
                {daysSinceUpdate}d ago
              </span>
            )}
          </div>

          {!isLast && (
            <button
              onClick={() => onAdvance(item)}
              className="flex items-center gap-0.5 rounded-md bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700 transition-colors hover:bg-primary-100 active:scale-95"
            >
              Next <ChevronRight className="h-3 w-3" />
            </button>
          )}
          {isLast && (
            <span className="text-[10px] font-medium text-emerald-600">✓ Mastered</span>
          )}
        </div>
      </div>
    </article>
  )
}

// Overlay version during drag — no sortable hooks, just static render
export function KanbanCardOverlay({ item }: { item: LosItem }) {
  return (
    <KanbanCard
      item={item}
      onAdvance={() => {}}
      onCardClick={() => {}}
      isDragOverlay
    />
  )
}