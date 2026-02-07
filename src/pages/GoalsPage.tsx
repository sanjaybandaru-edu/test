import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { FadeIn, AnimatedCard, AnimatedNumber } from '@/components/common/AnimatedComponents'
import { Target, Clock, BookOpen, Award, Edit3, Check } from 'lucide-react'

interface Goal {
  id: string; weekStart: string; hoursTarget: number; losTarget: number; quizTarget: number
  hoursActual: number; losActual: number; quizActual: number
}

export default function GoalsPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [targets, setTargets] = useState({ hoursTarget: 10, losTarget: 5, quizTarget: 80 })

  const { data: goal, isLoading } = useQuery({
    queryKey: ['weekly-goal'],
    queryFn: async () => {
      const { data } = await api.get<{ goal: Goal }>('/api/goals/current')
      setTargets({ hoursTarget: data.goal.hoursTarget, losTarget: data.goal.losTarget, quizTarget: data.goal.quizTarget })
      return data.goal
    },
  })

  const updateMut = useMutation({
    mutationFn: (t: typeof targets) => api.patch('/api/goals/current', t),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['weekly-goal'] }); setEditing(false) },
  })

  if (isLoading) return <LoadingSpinner className="mt-20" text="Loading goals..." />

  const metrics = [
    { label: 'Study Hours', icon: Clock, target: goal?.hoursTarget ?? 10, actual: goal?.hoursActual ?? 0, unit: 'h', color: 'text-purple-600', field: 'hoursTarget' as const },
    { label: 'LOS Mastered', icon: BookOpen, target: goal?.losTarget ?? 5, actual: goal?.losActual ?? 0, unit: '', color: 'text-emerald-600', field: 'losTarget' as const },
    { label: 'Quiz Score', icon: Award, target: goal?.quizTarget ?? 80, actual: goal?.quizActual ?? 0, unit: '%', color: 'text-amber-600', field: 'quizTarget' as const },
  ]

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
              <Target className="h-6 w-6 text-primary-600" /> Weekly Goals
            </h1>
            <p className="text-sm text-text-secondary">
              Week of {goal ? new Date(goal.weekStart).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : '—'}
            </p>
          </div>
          <button
            onClick={() => editing ? updateMut.mutate(targets) : setEditing(true)}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-secondary hover:bg-surface-tertiary"
          >
            {editing ? <><Check className="h-3.5 w-3.5" /> Save</> : <><Edit3 className="h-3.5 w-3.5" /> Edit Targets</>}
          </button>
        </div>
      </FadeIn>

      <div className="space-y-4">
        {metrics.map((m, i) => {
          const pct = m.target > 0 ? Math.min(100, Math.round((m.actual / m.target) * 100)) : 0
          return (
            <AnimatedCard key={m.label} delay={0.1 + i * 0.1}>
              <Card>
                <div className="flex items-center gap-3 mb-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tertiary ${m.color}`}>
                    <m.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-text-primary">{m.label}</p>
                    <p className="text-xs text-text-muted">
                      <AnimatedNumber value={m.actual} />{m.unit} of{' '}
                      {editing ? (
                        <input
                          type="number"
                          value={targets[m.field]}
                          onChange={e => setTargets(p => ({ ...p, [m.field]: Number(e.target.value) }))}
                          className="w-16 rounded border border-border px-1 py-0.5 text-xs"
                        />
                      ) : (
                        <span className="font-bold">{m.target}{m.unit}</span>
                      )} target
                    </p>
                  </div>
                  <span className={`text-2xl font-bold ${pct >= 100 ? 'text-emerald-600' : pct >= 50 ? m.color : 'text-text-muted'}`}>
                    {pct}%
                  </span>
                </div>
                <ProgressBar value={pct} size="md" />
              </Card>
            </AnimatedCard>
          )
        })}
      </div>
    </div>
  )
}