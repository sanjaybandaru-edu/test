import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { FadeIn } from '@/components/common/AnimatedComponents'
import { Search, BookOpen, StickyNote, Bookmark, MessageSquare, FileText, AlertTriangle, Loader2 } from 'lucide-react'

interface SearchResult {
  type: 'los' | 'note' | 'bookmark' | 'chat' | 'page' | 'mistake'
  id: string; title: string; snippet: string; link?: string; meta?: Record<string, unknown>
}

const TYPE_ICONS = {
  los: BookOpen, note: StickyNote, bookmark: Bookmark, chat: MessageSquare, page: FileText, mistake: AlertTriangle,
}
const TYPE_COLORS = {
  los: 'text-blue-600 bg-blue-50', note: 'text-emerald-600 bg-emerald-50', bookmark: 'text-amber-600 bg-amber-50',
  chat: 'text-purple-600 bg-purple-50', page: 'text-indigo-600 bg-indigo-50', mistake: 'text-red-600 bg-red-50',
}

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const debouncedQ = query.trim()

  const { data, isFetching } = useQuery({
    queryKey: ['search', debouncedQ],
    queryFn: async () => {
      if (debouncedQ.length < 2) return { results: [], totalCount: 0 }
      const { data } = await api.get<{ results: SearchResult[]; totalCount: number }>(`/api/search?q=${encodeURIComponent(debouncedQ)}`)
      return data
    },
    enabled: debouncedQ.length >= 2,
  })

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
          <Search className="h-6 w-6 text-primary-600" /> Smart Search
        </h1>
        <p className="text-sm text-text-secondary">Search across notes, bookmarks, LOS, AI chats, and mistakes</p>
      </FadeIn>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Type to search everything..."
          className="w-full rounded-xl border border-border bg-surface pl-10 pr-10 py-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          autoFocus
        />
        {isFetching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-text-muted" />}
      </div>

      {data && data.results.length > 0 && (
        <p className="text-xs text-text-muted">{data.totalCount} results for "{debouncedQ}"</p>
      )}

      <div className="space-y-2">
        {(data?.results ?? []).map((r) => {
          const Icon = TYPE_ICONS[r.type]
          const color = TYPE_COLORS[r.type]
          const inner = (
            <div className="flex items-start gap-3">
              <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${color}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <Badge variant="default">{r.type}</Badge>
                </div>
                <p className="text-sm font-medium text-text-primary line-clamp-1">{r.title}</p>
                <p className="text-xs text-text-muted line-clamp-2 mt-0.5">{r.snippet}</p>
              </div>
            </div>
          )
          const cls = "block rounded-xl border border-border bg-surface p-4 hover:bg-surface-tertiary transition-colors cursor-pointer"
          return r.link ? (
            <Link key={`${r.type}-${r.id}`} to={r.link} className={cls}>{inner}</Link>
          ) : (
            <div key={`${r.type}-${r.id}`} className={cls}>{inner}</div>
          )
        })}
      </div>

      {debouncedQ.length >= 2 && !isFetching && data?.results.length === 0 && (
        <Card className="text-center py-8 text-text-muted">
          <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No results found for "{debouncedQ}"</p>
        </Card>
      )}
    </div>
  )
}