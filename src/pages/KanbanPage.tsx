import { useMemo, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Columns3,
  CheckCircle2,
  BookOpen,
  Clock,
  TrendingUp,
} from 'lucide-react'
import { useKanbanData, useUpdateLos } from '@/hooks/useProgress'
import { useToast } from '@/components/common/Toast'
import { KanbanBoard } from '@/components/kanban/KanbanBoard'
import { KanbanFilters, type SortOption } from '@/components/kanban/KanbanFilters'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
  AnimatedNumber,
} from '@/components/common/AnimatedComponents'
import type { LosItem, Level, Status } from '@/types'
import { KANBAN_COLUMNS } from '@/config/constants'

const STATUS_ORDER: Status[] = KANBAN_COLUMNS.map((c) => c.id)

function sortItems(items: LosItem[], sortBy: SortOption): LosItem[] {
  const sorted = [...items]
  switch (sortBy) {
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title))
    case 'updated':
      return sorted.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
    case 'topic':
      return sorted.sort((a, b) => a.topic.localeCompare(b.topic) || a.title.localeCompare(b.title))
    case 'target':
      return sorted.sort((a, b) => {
        if (!a.targetDate) return 1
        if (!b.targetDate) return -1
        return a.targetDate.localeCompare(b.targetDate)
      })
    default:
      return sorted
  }
}

export default function KanbanPage() {
  const { columns, items, isLoading } = useKanbanData()
  const updateLos = useUpdateLos()
  const navigate = useNavigate()
  const toast = useToast()

  const [query, setQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState<'All' | Level>('All')
  const [topicFilter, setTopicFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState<'All' | Status>('All')
  const [sortBy, setSortBy] = useState<SortOption>('title')

  const topics = useMemo(
    () => Array.from(new Set(items.map((i) => i.topic))).sort(),
    [items],
  )

  // Unfiltered counts per status
  const unfilteredCounts = useMemo(() => {
    const counts: Record<Status, number> = { todo: 0, in_progress: 0, review: 0, mastered: 0 }
    for (const status of STATUS_ORDER) {
      counts[status] = columns[status].length
    }
    return counts
  }, [columns])

  // Apply filters + sort
  const { filteredColumns, filteredCount } = useMemo(() => {
    const q = query.trim().toLowerCase()

    const filtered: Record<Status, LosItem[]> = {
      todo: [],
      in_progress: [],
      review: [],
      mastered: [],
    }
    let count = 0

    for (const status of STATUS_ORDER) {
      if (statusFilter !== 'All' && status !== statusFilter) continue

      const items = columns[status].filter((item) => {
        if (q) {
          const searchable = `${item.title} ${item.topic} ${item.notes}`.toLowerCase()
          if (!searchable.includes(q)) return false
        }
        if (levelFilter !== 'All' && item.level !== levelFilter) return false
        if (topicFilter !== 'All' && item.topic !== topicFilter) return false
        return true
      })

      filtered[status] = sortItems(items, sortBy)
      count += filtered[status].length
    }

    return { filteredColumns: filtered, filteredCount: count }
  }, [columns, query, levelFilter, topicFilter, statusFilter, sortBy])

  const handleMove = useCallback(
    (itemId: string, newStatus: Status) => {
      const item = items.find((i) => i.id === itemId)
      const oldStatus = item?.status
      updateLos.mutate({ id: itemId, patch: { status: newStatus } })
      if (item && oldStatus && oldStatus !== newStatus) {
        const label = KANBAN_COLUMNS.find((c) => c.id === newStatus)?.label ?? newStatus
        toast.undoable(`Moved to ${label}`, () => {
          updateLos.mutate({ id: itemId, patch: { status: oldStatus } })
        })
      }
    },
    [updateLos, items, toast],
  )

  const handleAdvance = useCallback(
    (item: LosItem) => {
      const currentIdx = STATUS_ORDER.indexOf(item.status)
      const nextIdx = Math.min(currentIdx + 1, STATUS_ORDER.length - 1)
      const newStatus = STATUS_ORDER[nextIdx]
      updateLos.mutate({ id: item.id, patch: { status: newStatus } })
      const label = KANBAN_COLUMNS.find((c) => c.id === newStatus)?.label ?? newStatus
      toast.success(`Advanced to ${label}`)
    },
    [updateLos, toast],
  )

  const handleCardClick = useCallback(
    (item: LosItem) => {
      navigate(`/module/${item.moduleId}`)
    },
    [navigate],
  )

  // Stats
  const totalItems = items.length
  const masteredCount = unfilteredCounts.mastered
  const inProgressCount = unfilteredCounts.in_progress
  const reviewCount = unfilteredCounts.review
  const completionPct = totalItems > 0 ? Math.round((masteredCount / totalItems) * 100) : 0

  if (isLoading) {
    return <LoadingSpinner className="mt-20" text="Loading Kanban board..." />
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <FadeIn direction="up">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 text-white shadow-md shadow-primary-500/20">
            <Columns3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Kanban Board</h1>
            <p className="text-sm text-text-secondary">
              Track and manage your LOS study progress across stages.
            </p>
          </div>
        </div>
      </FadeIn>

      {/* Stats overview */}
      <StaggerContainer className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StaggerItem>
          <motion.div
            whileHover={{ y: -2, scale: 1.02 }}
            className="rounded-xl border border-border/50 bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xl font-bold text-text-primary tabular-nums">
                  <AnimatedNumber value={totalItems} />
                </p>
                <p className="text-[11px] text-text-muted">Total LOS</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -2, scale: 1.02 }}
            className="rounded-xl border border-border/50 bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xl font-bold text-text-primary tabular-nums">
                  <AnimatedNumber value={inProgressCount + reviewCount} />
                </p>
                <p className="text-[11px] text-text-muted">Active</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -2, scale: 1.02 }}
            className="rounded-xl border border-border/50 bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xl font-bold text-text-primary tabular-nums">
                  <AnimatedNumber value={masteredCount} />
                </p>
                <p className="text-[11px] text-text-muted">Mastered</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -2, scale: 1.02 }}
            className="rounded-xl border border-border/50 bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xl font-bold text-text-primary tabular-nums">
                  <AnimatedNumber value={completionPct} />%
                </p>
                <p className="text-[11px] text-text-muted">Complete</p>
              </div>
            </div>
            {/* Inline progress bar */}
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-tertiary">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 to-primary-500"
                initial={{ width: 0 }}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerContainer>

      {/* Filters */}
      <FadeIn delay={0.2}>
        <KanbanFilters
          query={query}
          onQueryChange={setQuery}
          levelFilter={levelFilter}
          onLevelChange={setLevelFilter}
          topicFilter={topicFilter}
          onTopicChange={setTopicFilter}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
          topics={topics}
          totalItems={totalItems}
          filteredCount={filteredCount}
        />
      </FadeIn>

      {/* Board */}
      <FadeIn delay={0.3}>
        <KanbanBoard
          columns={filteredColumns}
          unfilteredCounts={unfilteredCounts}
          onMove={handleMove}
          onAdvance={handleAdvance}
          onCardClick={handleCardClick}
          allItems={items}
        />
      </FadeIn>
    </div>
  )
}