import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { FadeIn, AnimatedCard } from '@/components/common/AnimatedComponents'
import { AlertTriangle, CheckCircle, RotateCcw, Trash2, Filter } from 'lucide-react'

interface Mistake {
  id: string; question: string; userAnswer: string; correctAnswer: string
  explanation: string; topic: string; retested: boolean; retestedAt: string | null; createdAt: string
}
interface MistakeStats { total: number; retested: number; unretestedCount: number; byTopic: Array<{ topic: string; count: number }> }

export default function MistakeJournalPage() {
  const [filter, setFilter] = useState<'all' | 'true' | 'false'>('false')
  const qc = useQueryClient()

  const { data: mistakes = [], isLoading } = useQuery({
    queryKey: ['mistakes', filter],
    queryFn: async () => {
      const params = filter === 'all' ? '' : `?retested=${filter}`
      const { data } = await api.get<{ mistakes: Mistake[] }>(`/api/mistakes${params}`)
      return data.mistakes
    },
  })

  const { data: stats } = useQuery({
    queryKey: ['mistake-stats'],
    queryFn: async () => { const { data } = await api.get<MistakeStats>('/api/mistakes/stats'); return data },
  })

  const retestMut = useMutation({
    mutationFn: (id: string) => api.patch(`/api/mistakes/${id}/retest`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['mistakes'] }); qc.invalidateQueries({ queryKey: ['mistake-stats'] }) },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/api/mistakes/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['mistakes'] }); qc.invalidateQueries({ queryKey: ['mistake-stats'] }) },
  })

  if (isLoading) return <LoadingSpinner className="mt-20" text="Loading mistakes..." />

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
          <AlertTriangle className="h-6 w-6 text-amber-500" /> Mistake Journal
        </h1>
        <p className="text-sm text-text-secondary">Every wrong answer saved with explanation. Retest to lock in learning.</p>
      </FadeIn>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="text-center py-3">
          <p className="text-2xl font-bold text-text-primary">{stats?.total ?? 0}</p>
          <p className="text-xs text-text-muted">Total</p>
        </Card>
        <Card className="text-center py-3">
          <p className="text-2xl font-bold text-amber-600">{stats?.unretestedCount ?? 0}</p>
          <p className="text-xs text-text-muted">Needs Retest</p>
        </Card>
        <Card className="text-center py-3">
          <p className="text-2xl font-bold text-emerald-600">{stats?.retested ?? 0}</p>
          <p className="text-xs text-text-muted">Retested</p>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-text-muted" />
        {(['false', 'true', 'all'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filter === f ? 'bg-primary-100 text-primary-700' : 'text-text-muted hover:bg-surface-tertiary'}`}>
            {f === 'false' ? 'Needs Retest' : f === 'true' ? 'Retested' : 'All'}
          </button>
        ))}
      </div>

      {/* Mistakes list */}
      {mistakes.length === 0 ? (
        <Card className="text-center py-8 text-text-muted">
          <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>No mistakes here!</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {mistakes.map((m, i) => (
            <AnimatedCard key={m.id} delay={i * 0.03}>
              <Card className={`${m.retested ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {m.topic && <Badge variant="default">{m.topic}</Badge>}
                      {m.retested ? <Badge variant="success">Retested</Badge> : <Badge variant="warning">Needs Retest</Badge>}
                      <span className="text-[10px] text-text-muted">{new Date(m.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-sm font-medium text-text-primary">{m.question}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-red-50 border border-red-200 p-2">
                        <span className="font-medium text-red-700">Your answer:</span>
                        <p className="text-red-600 mt-0.5">{m.userAnswer}</p>
                      </div>
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2">
                        <span className="font-medium text-emerald-700">Correct:</span>
                        <p className="text-emerald-600 mt-0.5">{m.correctAnswer}</p>
                      </div>
                    </div>
                    {m.explanation && (
                      <p className="mt-2 text-xs text-text-secondary bg-surface-tertiary rounded-lg p-2">{m.explanation}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    {!m.retested && (
                      <button onClick={() => retestMut.mutate(m.id)} className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-100" title="Mark as retested">
                        <RotateCcw className="h-3 w-3" /> Retested
                      </button>
                    )}
                    <button onClick={() => deleteMut.mutate(m.id)} className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-text-muted hover:bg-red-50 hover:text-red-600" title="Delete">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </Card>
            </AnimatedCard>
          ))}
        </div>
      )}
    </div>
  )
}