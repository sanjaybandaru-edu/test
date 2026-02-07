import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Inbox } from 'lucide-react'
import type { LosItem, Status } from '@/types'
import { KanbanCard } from './KanbanCard'

const COLUMN_STYLES: Record<Status, { gradient: string; dotColor: string; bgDot: string; emptyText: string }> = {
  todo: {
    gradient: 'from-slate-500/10 to-slate-400/5',
    dotColor: 'bg-slate-400',
    bgDot: '#94a3b8',
    emptyText: 'No items in backlog',
  },
  in_progress: {
    gradient: 'from-blue-500/10 to-indigo-400/5',
    dotColor: 'bg-blue-500',
    bgDot: '#3b82f6',
    emptyText: 'Start studying to move items here',
  },
  review: {
    gradient: 'from-amber-500/10 to-orange-400/5',
    dotColor: 'bg-amber-500',
    bgDot: '#f59e0b',
    emptyText: 'Items ready for review will appear here',
  },
  mastered: {
    gradient: 'from-emerald-500/10 to-green-400/5',
    dotColor: 'bg-emerald-500',
    bgDot: '#10b981',
    emptyText: 'Mastered items will appear here',
  },
}

interface KanbanColumnProps {
  id: Status
  title: string
  hint: string
  items: LosItem[]
  totalForStatus: number
  onAdvance: (item: LosItem) => void
  onCardClick: (item: LosItem) => void
}

export function KanbanColumn({
  id,
  title,
  hint,
  items,
  totalForStatus,
  onAdvance,
  onCardClick,
}: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id })
  const colStyle = COLUMN_STYLES[id]
  const progressPct = totalForStatus > 0 ? (items.length / totalForStatus) * 100 : 0

  return (
    <section
      ref={setNodeRef}
      className={`flex min-h-[300px] flex-col rounded-2xl border transition-all duration-200 ${
        isOver
          ? 'border-primary-400 bg-primary-50/40 shadow-lg shadow-primary-500/10 scale-[1.01]'
          : 'border-border/60 bg-surface-tertiary/30'
      }`}
    >
      {/* Column header */}
      <header className={`rounded-t-2xl bg-gradient-to-b ${colStyle.gradient} p-3 pb-2`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${colStyle.dotColor}`} />
            <h3 className="text-sm font-bold text-text-primary">{title}</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-surface px-2 text-xs font-bold text-text-secondary shadow-sm">
              {items.length}
            </span>
            {items.length !== totalForStatus && (
              <span className="text-[10px] text-text-muted">/ {totalForStatus}</span>
            )}
          </div>
        </div>
        <p className="mt-1 text-[11px] text-text-muted leading-relaxed">{hint}</p>

        {/* Mini progress bar */}
        {totalForStatus > 0 && (
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/50">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%`, backgroundColor: colStyle.bgDot }}
            />
          </div>
        )}
      </header>

      {/* Card list — NO framer-motion wrappers to avoid conflicting with dnd-kit transforms */}
      <div className="flex flex-1 flex-col gap-2 p-2 overflow-y-auto max-h-[calc(100vh-320px)]">
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.map((item) => (
            <KanbanCard
              key={item.id}
              item={item}
              onAdvance={onAdvance}
              onCardClick={onCardClick}
            />
          ))}
        </SortableContext>

        {items.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/60 p-6 text-center">
            <Inbox className="h-8 w-8 text-text-muted/30" />
            <p className="text-xs text-text-muted">{colStyle.emptyText}</p>
            <p className="text-[10px] text-text-muted/60">Drop LOS cards here</p>
          </div>
        )}
      </div>
    </section>
  )
}