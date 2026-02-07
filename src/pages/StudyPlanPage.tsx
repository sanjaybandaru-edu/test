import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { ProgressBar } from '@/components/common/ProgressBar'
import { FadeIn, StaggerContainer, StaggerItem, AnimatedCard } from '@/components/common/AnimatedComponents'
import { Calendar, Target, BookOpen, AlertTriangle, RotateCcw, Brain, Clock, ChevronRight, Sparkles, Loader2, Zap } from 'lucide-react'

interface StudyTask {
  type: 'review' | 'study' | 'retest' | 'weak_review'
  priority: number
  title: string
  description: string
  pageId?: string
  moduleId?: string
  mistakeId?: string
  topic?: string
  estimatedMinutes: number
  needsGeneration?: boolean
}

interface StudyPlan {
  daysUntilExam: number | null
  examDate: string | null
  tasks: StudyTask[]
  totalEstimatedMinutes: number
  topicGaps: Array<{ topic: string; weight: number; masteryRate: number; gap: number }>
  summary: { reviewCount: number; weakCount: number; mistakeCount: number; newCount: number }
}

const TYPE_CONFIG = {
  review: { icon: RotateCcw, color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200', label: 'Review' },
  retest: { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', label: 'Retest' },
  weak_review: { icon: Brain, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', label: 'Weak' },
  study: { icon: BookOpen, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', label: 'New' },
}

export default function StudyPlanPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [generatingModuleId, setGeneratingModuleId] = useState<string | null>(null)

  const { data: plan, isLoading } = useQuery({
    queryKey: ['study-plan'],
    queryFn: async () => {
      const { data } = await api.get<StudyPlan>('/api/study-plan/today')
      return data
    },
  })

  // Generate content for a module, then poll for completion
  const generateMut = useMutation({
    mutationFn: async (moduleId: string) => {
      setGeneratingModuleId(moduleId)
      // Trigger generation
      await api.post(`/api/content/module/${moduleId}/generate`)

      // Poll until done (max 120s)
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 2000))
        const { data } = await api.get<{ status: { status: string; pagesGenerated: number } }>(
          `/api/content/module/${moduleId}/status`
        )
        if (data.status.status === 'done') {
          return { moduleId, pagesGenerated: data.status.pagesGenerated }
        }
        if (data.status.status === 'error') {
          throw new Error('Generation failed')
        }
      }
      throw new Error('Generation timed out')
    },
    onSuccess: (result) => {
      setGeneratingModuleId(null)
      // Refresh the study plan to get updated pageIds
      qc.invalidateQueries({ queryKey: ['study-plan'] })
      // Navigate to the module page
      navigate(`/module/${result.moduleId}`)
    },
    onError: () => {
      setGeneratingModuleId(null)
    },
  })

  if (isLoading) return <LoadingSpinner className="mt-20" text="Generating your study plan..." />

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-text-primary flex items-center gap-2">
              <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-primary-600" /> Today's Study Plan
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary">AI-generated tasks based on your progress, weak areas, and exam date</p>
          </div>
          {plan?.daysUntilExam !== null && (
            <div className="text-left sm:text-right">
              <div className="flex items-center gap-2 text-primary-600">
                <Calendar className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="text-xl sm:text-2xl font-bold">{plan?.daysUntilExam}</span>
              </div>
              <p className="text-xs text-text-muted">days until exam</p>
            </div>
          )}
        </div>
      </FadeIn>

      {/* Summary cards */}
      <StaggerContainer className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Due Reviews', value: plan?.summary.reviewCount ?? 0, icon: RotateCcw, color: 'text-purple-600' },
          { label: 'Weak LOS', value: plan?.summary.weakCount ?? 0, icon: Brain, color: 'text-red-600' },
          { label: 'Mistakes', value: plan?.summary.mistakeCount ?? 0, icon: AlertTriangle, color: 'text-amber-600' },
          { label: 'New Material', value: plan?.summary.newCount ?? 0, icon: BookOpen, color: 'text-blue-600' },
        ].map((s) => (
          <StaggerItem key={s.label}>
            <Card className="text-center py-3 sm:py-4">
              <s.icon className={`h-4 w-4 sm:h-5 sm:w-5 mx-auto mb-1 ${s.color}`} />
              <p className="text-xl sm:text-2xl font-bold text-text-primary">{s.value}</p>
              <p className="text-[10px] sm:text-xs text-text-muted">{s.label}</p>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>

      {/* Time estimate */}
      <AnimatedCard delay={0.2}>
        <Card className="flex items-center gap-3 py-3 px-4">
          <Clock className="h-5 w-5 text-text-muted flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-text-primary">Estimated study time today</p>
            <p className="text-xs text-text-muted">{plan?.tasks.length ?? 0} tasks</p>
          </div>
          <span className="text-lg font-bold text-primary-600 flex-shrink-0">{plan?.totalEstimatedMinutes ?? 0} min</span>
        </Card>
      </AnimatedCard>

      {/* Generating overlay */}
      {generatingModuleId && (
        <Card className="border-primary-300 bg-primary-50">
          <div className="flex items-center gap-3 py-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary-600" />
            <div>
              <p className="text-sm font-medium text-text-primary">Generating content with AI...</p>
              <p className="text-xs text-text-muted">This may take 30–60 seconds. Creating explanations, examples, formulas, and practice problems.</p>
            </div>
          </div>
        </Card>
      )}

      {/* Task list */}
      <FadeIn delay={0.3}>
        <h2 className="text-sm font-semibold text-text-primary mb-3">Your Tasks</h2>
        {!plan?.tasks.length ? (
          <Card className="text-center py-8 text-text-muted">
            <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>All caught up! No tasks for today.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {plan.tasks.map((task, i) => {
              const cfg = TYPE_CONFIG[task.type]
              const Icon = cfg.icon
              const isGenerating = generatingModuleId === task.moduleId
              return (
                <AnimatedCard key={i} delay={0.3 + i * 0.05}>
                  <div className={`rounded-xl border ${cfg.border} ${cfg.bg} p-3 sm:p-4 flex items-center gap-3`}>
                    <div className={`flex h-8 w-8 sm:h-9 sm:w-9 flex-shrink-0 items-center justify-center rounded-lg bg-surface/80 ${cfg.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <Badge variant={task.type === 'review' ? 'info' : task.type === 'retest' ? 'warning' : task.type === 'weak_review' ? 'danger' : 'default'}>
                          {cfg.label}
                        </Badge>
                        <span className="text-[10px] sm:text-xs text-text-muted">~{task.estimatedMinutes} min</span>
                        {task.needsGeneration && (
                          <Badge variant="warning">Needs Generation</Badge>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-text-primary mt-0.5 line-clamp-1">{task.title}</p>
                      <p className="text-[10px] sm:text-xs text-text-muted">{task.description}</p>
                    </div>

                    {/* Action button */}
                    {task.needsGeneration && task.moduleId ? (
                      <button
                        onClick={() => generateMut.mutate(task.moduleId!)}
                        disabled={!!generatingModuleId}
                        className="flex items-center gap-1.5 rounded-lg bg-primary-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-primary-700 disabled:opacity-50 flex-shrink-0"
                      >
                        {isGenerating ? (
                          <><Loader2 className="h-3 w-3 animate-spin" /> Generating...</>
                        ) : (
                          <><Zap className="h-3 w-3" /> Generate</>
                        )}
                      </button>
                    ) : task.pageId ? (
                      <Link
                        to={`/learn/${task.pageId}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface border border-border hover:bg-surface-tertiary flex-shrink-0"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    ) : task.moduleId ? (
                      <Link
                        to={`/module/${task.moduleId}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface border border-border hover:bg-surface-tertiary flex-shrink-0"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    ) : null}
                  </div>
                </AnimatedCard>
              )
            })}
          </div>
        )}
      </FadeIn>

      {/* Topic gaps */}
      {plan?.topicGaps && plan.topicGaps.length > 0 && (
        <FadeIn delay={0.5}>
          <Card>
            <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <Target className="h-4 w-4" /> Priority Topics (by exam weight × gap)
            </h3>
            <div className="space-y-3">
              {plan.topicGaps.map((g) => (
                <div key={g.topic}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-text-primary font-medium truncate">{g.topic}</span>
                    <span className="text-text-muted flex-shrink-0 ml-2">{g.masteryRate}% · {g.weight}%w</span>
                  </div>
                  <ProgressBar value={g.masteryRate} size="sm" />
                </div>
              ))}
            </div>
          </Card>
        </FadeIn>
      )}
    </div>
  )
}