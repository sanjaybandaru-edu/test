import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useModules, useLosItems } from '@/hooks/useProgress'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Card } from '@/components/common/Card'
import { ProgressBar } from '@/components/common/ProgressBar'
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
} from '@/components/common/AnimatedComponents'
import { BookOpen, ChevronRight, ArrowLeft, FileText, Layers } from 'lucide-react'
import { SUBJECTS } from '@/config/constants'
import type { ModuleSummary } from '@/types'

const SUBJECT_GRADIENTS = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-purple-500 to-violet-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-cyan-500 to-blue-600',
  'from-indigo-500 to-purple-600',
  'from-teal-500 to-emerald-600',
  'from-orange-500 to-red-600',
  'from-fuchsia-500 to-purple-600',
]

const SUBJECT_BG_LIGHT = [
  'bg-blue-50',
  'bg-emerald-50',
  'bg-purple-50',
  'bg-amber-50',
  'bg-rose-50',
  'bg-cyan-50',
  'bg-indigo-50',
  'bg-teal-50',
  'bg-orange-50',
  'bg-fuchsia-50',
]

export default function SubjectsPage() {
  const { subjectId } = useParams<{ subjectId?: string }>()
  const { data: modules = [], isLoading } = useModules()
  const { data: losItems = [] } = useLosItems()

  // Compute subject completion from LOS items
  const subjectProgress = useMemo(() => {
    const map: Record<string, { total: number; mastered: number }> = {}
    for (const item of losItems) {
      if (!map[item.topic]) map[item.topic] = { total: 0, mastered: 0 }
      map[item.topic].total++
      if (item.status === 'mastered') map[item.topic].mastered++
    }
    return map
  }, [losItems])

  const subjectGroups = useMemo(() => {
    const groups: Record<string, ModuleSummary[]> = {}
    modules.forEach((m) => {
      if (!groups[m.subjectName]) groups[m.subjectName] = []
      groups[m.subjectName].push(m)
    })
    return groups
  }, [modules])

  if (isLoading) {
    return <LoadingSpinner className="mt-20" text="Loading subjects..." />
  }

  // Subject detail view
  if (subjectId) {
    const subjectIdx = SUBJECTS.findIndex((s) => s.id === subjectId)
    const subject = SUBJECTS[subjectIdx]
    const subjectModules = modules.filter(
      (m) => m.subjectName === subject?.name || m.subjectName === subjectId,
    )
    const gradient = SUBJECT_GRADIENTS[subjectIdx % SUBJECT_GRADIENTS.length]

    return (
      <div className="space-y-6">
        {/* Header with gradient banner */}
        <FadeIn direction="up">
          <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-r ${gradient} p-6 text-white shadow-lg`}>
            <motion.div
              className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className="absolute -bottom-4 -right-4 h-20 w-20 rounded-full bg-white/5"
              animate={{ scale: [1, 1.3, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            />
            <div className="relative flex items-center gap-4">
              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
                <Link
                  to="/subjects"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm transition-colors hover:bg-white/30"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </motion.div>
              <div>
                <h1 className="text-2xl font-bold">{subject?.name ?? subjectId}</h1>
                <p className="mt-0.5 text-sm text-white/70">
                  {subjectModules.length} modules available
                </p>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Module list */}
        <StaggerContainer className="space-y-3">
          {subjectModules.map((m) => (
            <StaggerItem key={m.id}>
              <Link to={`/module/${m.id}`}>
                <motion.div whileHover={{ x: 4, scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                  <Card hover className="group">
                    <div className="flex items-center gap-4">
                      <motion.div
                        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-purple-100 text-primary-600"
                        whileHover={{ rotate: 5, scale: 1.1 }}
                      >
                        <FileText className="h-5 w-5" />
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-600">
                            M{String(m.moduleNumber).padStart(2, '0')}
                          </span>
                          <h3 className="truncate text-sm font-semibold text-text-primary">
                            {m.moduleTitle}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {m.losCount} Learning Outcome{m.losCount !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Card>
                </motion.div>
              </Link>
            </StaggerItem>
          ))}

          {subjectModules.length === 0 && (
            <StaggerItem>
              <Card>
                <p className="py-8 text-center text-sm text-text-muted">
                  No modules found for this subject.
                </p>
              </Card>
            </StaggerItem>
          )}
        </StaggerContainer>
      </div>
    )
  }

  // Subject grid overview
  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Subjects</h1>
            <p className="mt-1 text-sm text-text-secondary">
              Browse all 10 CFA Level I subjects and {modules.length} modules.
            </p>
          </div>
          <motion.div
            className="flex items-center gap-2 rounded-xl bg-primary-50 px-3 py-1.5"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, type: 'spring' }}
          >
            <Layers className="h-4 w-4 text-primary-600" />
            <span className="text-xs font-semibold text-primary-600">{modules.length} modules total</span>
          </motion.div>
        </div>
      </FadeIn>

      <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SUBJECTS.map((subject, idx) => {
          const subjectModules = subjectGroups[subject.name] ?? []
          const totalLos = subjectModules.reduce((sum, m) => sum + m.losCount, 0)
          const gradient = SUBJECT_GRADIENTS[idx % SUBJECT_GRADIENTS.length]
          const bgLight = SUBJECT_BG_LIGHT[idx % SUBJECT_BG_LIGHT.length]

          const sp = subjectProgress[subject.name]
          const completionPct = sp && sp.total > 0 ? Math.round((sp.mastered / sp.total) * 100) : 0

          return (
            <StaggerItem key={subject.id}>
              <Link to={`/subjects/${subject.id}`}>
                <motion.div
                  whileHover={{ y: -6, scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="group h-full overflow-hidden rounded-2xl border border-border/50 bg-surface shadow-sm transition-shadow hover:shadow-lg hover:shadow-primary-500/10"
                >
                  {/* Colored header strip */}
                  <motion.div
                    className={`h-2 bg-gradient-to-r ${gradient}`}
                    whileHover={{ height: 4 }}
                    transition={{ duration: 0.2 }}
                  />
                  <div className="p-5">
                    <div className="flex items-start gap-3">
                      <motion.div
                        className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${bgLight}`}
                        whileHover={{ rotate: 10, scale: 1.1 }}
                      >
                        <BookOpen className="h-5 w-5 text-text-secondary" />
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold leading-snug text-text-primary group-hover:text-primary-600 transition-colors">
                          {subject.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {subjectModules.length} modules · {totalLos} LOS
                        </p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <ProgressBar value={completionPct} size="sm" />
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-text-muted">{completionPct}% complete</span>
                        <motion.span
                          className="text-[11px] font-semibold text-primary-500"
                          initial={{ opacity: 0 }}
                          whileHover={{ opacity: 1 }}
                        >
                          {completionPct > 0 ? 'Continue →' : 'Start →'}
                        </motion.span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </Link>
            </StaggerItem>
          )
        })}
      </StaggerContainer>
    </div>
  )
}