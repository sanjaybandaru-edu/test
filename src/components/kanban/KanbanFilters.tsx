import { Search, SlidersHorizontal, ArrowUpDown, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import type { Level, Status } from '@/types'
import { LEVELS, KANBAN_COLUMNS } from '@/config/constants'

export type SortOption = 'title' | 'updated' | 'topic' | 'target'

interface KanbanFiltersProps {
  query: string
  onQueryChange: (v: string) => void
  levelFilter: 'All' | Level
  onLevelChange: (v: 'All' | Level) => void
  topicFilter: string
  onTopicChange: (v: string) => void
  statusFilter: 'All' | Status
  onStatusChange: (v: 'All' | Status) => void
  sortBy: SortOption
  onSortChange: (v: SortOption) => void
  topics: string[]
  totalItems: number
  filteredCount: number
}

export function KanbanFilters({
  query,
  onQueryChange,
  levelFilter,
  onLevelChange,
  topicFilter,
  onTopicChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
  topics,
  totalItems,
  filteredCount,
}: KanbanFiltersProps) {
  const hasActiveFilters =
    query.trim() !== '' ||
    levelFilter !== 'All' ||
    topicFilter !== 'All' ||
    statusFilter !== 'All'

  const clearFilters = () => {
    onQueryChange('')
    onLevelChange('All')
    onTopicChange('All')
    onStatusChange('All')
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search LOS by title, topic, or notes..."
            className="w-full rounded-xl border border-border bg-surface py-2.5 pl-10 pr-3 text-sm text-text-primary outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 focus:shadow-sm"
          />
          {query && (
            <button
              onClick={() => onQueryChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-text-muted hover:bg-surface-tertiary hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-text-muted" />

          <select
            value={topicFilter}
            onChange={(e) => onTopicChange(e.target.value)}
            className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text-primary outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20"
          >
            <option value="All">All Subjects</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={levelFilter}
            onChange={(e) => onLevelChange(e.target.value as 'All' | Level)}
            className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text-primary outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20"
          >
            <option value="All">All Levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value as 'All' | Status)}
            className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text-primary outline-none transition-all focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20"
          >
            <option value="All">All Statuses</option>
            {KANBAN_COLUMNS.map((col) => (
              <option key={col.id} value={col.id}>
                {col.label}
              </option>
            ))}
          </select>

          {/* Sort */}
          <div className="flex items-center gap-1 rounded-xl border border-border bg-surface px-2 py-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-text-muted" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="bg-transparent text-sm text-text-primary outline-none cursor-pointer"
            >
              <option value="title">Sort: A–Z</option>
              <option value="updated">Sort: Recently Updated</option>
              <option value="topic">Sort: Subject</option>
              <option value="target">Sort: Target Date</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active filter indicator */}
      <AnimatePresence>
        {hasActiveFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2"
          >
            <span className="text-xs text-text-muted">
              Showing <span className="font-semibold text-text-primary">{filteredCount}</span> of{' '}
              <span className="font-semibold text-text-primary">{totalItems}</span> items
            </span>
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary-600 hover:bg-primary-50 transition-colors"
            >
              <X className="h-3 w-3" />
              Clear filters
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}