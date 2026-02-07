import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { FadeIn } from '@/components/common/AnimatedComponents'
import { Calendar, ChevronLeft, ChevronRight as ChevronRightIcon } from 'lucide-react'

interface ReviewItem {
  id: string; losPageId: string; scrollPercent: number; confidence: number
  nextReviewAt: string | null; lastReadAt: string | null; interval: number
  losPage: { losTitle: string; moduleId: string }
}

export default function RevisionCalendarPage() {
  const [monthOffset, setMonthOffset] = useState(0)

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['review-calendar'],
    queryFn: async () => {
      const { data } = await api.get<{ items: ReviewItem[] }>('/api/reviews/due')
      return data.items ?? []
    },
  })

  const today = new Date()
  const viewDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1)
  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDow = new Date(year, month, 1).getDay()

  // Group reviews by date
  const reviewsByDate: Record<string, ReviewItem[]> = {}
  for (const r of reviews) {
    if (r.nextReviewAt) {
      const d = r.nextReviewAt.slice(0, 10)
      if (!reviewsByDate[d]) reviewsByDate[d] = []
      reviewsByDate[d].push(r)
    }
  }

  const todayStr = today.toISOString().slice(0, 10)
  const cells: Array<{ day: number; dateStr: string }> = []
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({ day: d, dateStr })
  }

  if (isLoading) return <LoadingSpinner className="mt-20" text="Loading calendar..." />

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
          <Calendar className="h-6 w-6 text-primary-600" /> Revision Calendar
        </h1>
        <p className="text-sm text-text-secondary">Spaced repetition schedule. Items due for review each day.</p>
      </FadeIn>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setMonthOffset(p => p - 1)} className="rounded-lg p-1.5 hover:bg-surface-tertiary">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="text-sm font-semibold text-text-primary">
            {viewDate.toLocaleDateString('en', { month: 'long', year: 'numeric' })}
          </h3>
          <button onClick={() => setMonthOffset(p => p + 1)} className="rounded-lg p-1.5 hover:bg-surface-tertiary">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="bg-surface-tertiary py-1.5 text-center text-[10px] font-medium text-text-muted">{d}</div>
          ))}
          {Array.from({ length: firstDow }).map((_, i) => (
            <div key={`empty-${i}`} className="bg-surface min-h-[60px]" />
          ))}
          {cells.map(({ day, dateStr }) => {
            const items = reviewsByDate[dateStr] ?? []
            const isToday = dateStr === todayStr
            const isPast = dateStr < todayStr && items.length > 0
            return (
              <div key={dateStr} className={`bg-surface min-h-[60px] p-1 ${isToday ? 'ring-2 ring-primary-500 ring-inset' : ''}`}>
                <div className={`text-[10px] font-medium ${isToday ? 'text-primary-600' : 'text-text-muted'}`}>{day}</div>
                {items.length > 0 && (
                  <div className={`mt-0.5 rounded px-1 py-0.5 text-[9px] font-medium ${isPast ? 'bg-red-100 text-red-700' : 'bg-primary-100 text-primary-700'}`}>
                    {items.length} review{items.length > 1 ? 's' : ''}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* Today's reviews */}
      <FadeIn delay={0.3}>
        <h2 className="text-sm font-semibold text-text-primary mb-3">Due Today ({reviewsByDate[todayStr]?.length ?? 0})</h2>
        {(reviewsByDate[todayStr] ?? []).length === 0 ? (
          <Card className="text-center py-6 text-text-muted text-sm">No reviews due today!</Card>
        ) : (
          <div className="space-y-2">
            {reviewsByDate[todayStr]!.map(r => (
              <Card key={r.id} className="flex items-center gap-3 py-3 px-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary line-clamp-1">{r.losPage.losTitle}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant={r.confidence <= 2 ? 'danger' : 'warning'}>Conf: {r.confidence}/5</Badge>
                    <span className="text-xs text-text-muted">Interval: {r.interval}d</span>
                  </div>
                </div>
                <Link to={`/learn/${r.losPageId}`} className="rounded-lg bg-primary-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-primary-700">
                  Review
                </Link>
              </Card>
            ))}
          </div>
        )}
      </FadeIn>
    </div>
  )
}