import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { ProgressBar } from '@/components/common/ProgressBar'
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
  AnimatedNumber,
  AnimatedCard,
} from '@/components/common/AnimatedComponents'
import {
  Target,
  Flame,
  BookOpen,
  Clock,
  Brain,
  TrendingUp,
  BarChart3,
} from 'lucide-react'
import { SUBJECTS, SUBJECT_CHART_COLORS, SUBJECT_WEIGHTS } from '@/config/constants'

interface Stats {
  total: number
  mastered: number
  completionRate: number
  dueSoon: number
  studyStreak: number
}

interface ReviewStats {
  totalReviewed: number
  dueCount: number
  upcomingCount: number
}

interface StudyTimeStats {
  totalMinutes: number
  totalHours: number
  pagesRead: number
  pagesCompleted: number
  avgConfidence: number
  daily: { date: string; minutes: number }[]
  recentActivity: {
    losTitle: string
    moduleId: string
    timeMinutes: number
    scrollPercent: number
    confidence: number
    lastReadAt: string | null
  }[]
}

interface LosItem {
  id: string
  topic: string
  status: string
}


export default function AnalyticsPage() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const { data } = await api.get<Stats>('/api/stats')
      return data
    },
  })

  const { data: reviewStats } = useQuery({
    queryKey: ['review-stats'],
    queryFn: async () => {
      const { data } = await api.get<ReviewStats>('/api/reviews/stats')
      return data
    },
  })

  const { data: losItems = [] } = useQuery({
    queryKey: ['los-items-analytics'],
    queryFn: async () => {
      const { data } = await api.get<{ items: LosItem[] }>('/api/los')
      return data.items
    },
  })

  const { data: studyTime } = useQuery({
    queryKey: ['study-time'],
    queryFn: async () => {
      const { data } = await api.get<StudyTimeStats>('/api/content/study-time')
      return data
    },
  })

  if (statsLoading) return <LoadingSpinner className="mt-20" text="Loading analytics..." />

  // Calculate per-subject stats
  const subjectStats = SUBJECTS.map((subject) => {
    const items = losItems.filter((i) => i.topic === subject.name)
    const mastered = items.filter((i) => i.status === 'mastered').length
    const inProgress = items.filter((i) => i.status === 'in_progress').length
    const review = items.filter((i) => i.status === 'review').length
    const todo = items.filter((i) => i.status === 'todo').length
    const total = items.length
    return {
      ...subject,
      total,
      mastered,
      inProgress,
      review,
      todo,
      pct: total > 0 ? Math.round((mastered / total) * 100) : 0,
      color: SUBJECT_CHART_COLORS[subject.name] ?? '#6366f1',
      weight: SUBJECT_WEIGHTS[subject.name] ?? '',
    }
  })

  const statusCounts = {
    todo: losItems.filter((i) => i.status === 'todo').length,
    in_progress: losItems.filter((i) => i.status === 'in_progress').length,
    review: losItems.filter((i) => i.status === 'review').length,
    mastered: losItems.filter((i) => i.status === 'mastered').length,
  }

  // Pie chart data
  const pieData = [
    { name: 'Mastered', value: statusCounts.mastered, color: '#10b981' },
    { name: 'Review', value: statusCounts.review, color: '#f59e0b' },
    { name: 'In Progress', value: statusCounts.in_progress, color: '#6366f1' },
    { name: 'Backlog', value: statusCounts.todo, color: '#94a3b8' },
  ].filter((d) => d.value > 0)

  // Radial data for completion
  const radialData = [{ name: 'Complete', value: stats?.completionRate ?? 0, fill: '#6366f1' }]

  // Bar chart data for subjects
  const subjectBarData = subjectStats
    .filter((s) => s.total > 0)
    .map((s) => ({
      name: s.name.length > 15 ? s.name.slice(0, 15) + '…' : s.name,
      mastered: s.mastered,
      inProgress: s.inProgress,
      review: s.review,
      todo: s.todo,
    }))

  // Weekly activity from real study time data
  const weeklyData = (studyTime?.daily ?? []).map(d => {
    const date = new Date(d.date + 'T00:00:00')
    return {
      day: date.toLocaleDateString('en', { weekday: 'short' }),
      minutes: d.minutes,
    }
  })

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Analytics</h1>
          <p className="text-sm text-text-secondary">Track your CFA Level I study progress with detailed insights.</p>
        </div>
      </FadeIn>

      {/* Overview stat cards */}
      <StaggerContainer className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.02 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <motion.div
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-100 to-purple-100 text-primary-600"
                whileHover={{ rotate: 10 }}
              >
                <Target className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-2xl font-bold text-text-primary"><AnimatedNumber value={stats?.completionRate ?? 0} />%</p>
                <p className="text-xs text-text-muted">Completion</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.02 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <motion.div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-100 to-green-100 text-emerald-600" whileHover={{ rotate: 10 }}>
                <BookOpen className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-2xl font-bold text-text-primary">
                  <AnimatedNumber value={stats?.mastered ?? 0} />/{stats?.total ?? 0}
                </p>
                <p className="text-xs text-text-muted">LOS Mastered</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.02 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <motion.div
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-100 to-amber-100 text-amber-600"
                animate={{ rotate: [0, -5, 5, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Flame className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-2xl font-bold text-text-primary"><AnimatedNumber value={stats?.studyStreak ?? 0} /></p>
                <p className="text-xs text-text-muted">Day Streak</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div whileHover={{ y: -3, scale: 1.02 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <motion.div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-100 to-violet-100 text-purple-600" whileHover={{ rotate: 10 }}>
                <Brain className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-2xl font-bold text-text-primary"><AnimatedNumber value={reviewStats?.dueCount ?? 0} /></p>
                <p className="text-xs text-text-muted">Due for Review</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerContainer>

      {/* Charts row: Radial + Pie + Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Radial completion */}
        <AnimatedCard delay={0.2} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-text-primary">Overall Mastery</h3>
          <p className="mb-3 text-xs text-text-muted">Total completion rate</p>
          <div className="relative mx-auto h-44 w-44">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart cx="50%" cy="50%" innerRadius="70%" outerRadius="100%" barSize={14} data={radialData} startAngle={90} endAngle={-270}>
                <RadialBar dataKey="value" cornerRadius={10} background={{ fill: 'var(--color-surface-tertiary)' }} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                className="text-3xl font-bold text-text-primary"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5, type: 'spring', stiffness: 200 }}
              >
                {stats?.completionRate ?? 0}%
              </motion.span>
              <span className="text-xs text-text-muted">mastered</span>
            </div>
          </div>
        </AnimatedCard>

        {/* Status pie chart */}
        <AnimatedCard delay={0.3} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-text-primary flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Status Distribution
          </h3>
          <p className="mb-3 text-xs text-text-muted">LOS across all subjects</p>
          <div className="flex items-center gap-4">
            <div className="h-40 w-40 flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={35} outerRadius={65} dataKey="value" strokeWidth={0}>
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2">
              {pieData.map((d) => (
                <div key={d.name} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  <span className="text-xs text-text-secondary">{d.name}</span>
                  <span className="ml-auto text-xs font-bold tabular-nums text-text-primary">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </AnimatedCard>

        {/* Weekly study time */}
        <AnimatedCard delay={0.4} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
          <h3 className="mb-1 text-sm font-semibold text-text-primary flex items-center gap-2">
            <Clock className="h-4 w-4" /> Study Time
          </h3>
          <p className="mb-3 text-xs text-text-muted">
            Total: <span className="font-bold text-text-primary">{studyTime?.totalHours ?? 0}h</span> · {studyTime?.pagesCompleted ?? 0} pages completed
          </p>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={weeklyData}>
              <defs>
                <linearGradient id="gradMinutes" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" strokeOpacity={0.3} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} unit=" min" />
              <Tooltip contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '12px', fontSize: '12px' }} formatter={(value: unknown) => [`${value} min`, 'Study Time']} />
              <Area type="monotone" dataKey="minutes" stroke="#6366f1" fill="url(#gradMinutes)" strokeWidth={2} name="Study Time" />
            </AreaChart>
          </ResponsiveContainer>
        </AnimatedCard>
      </div>

      {/* Subject stacked bar chart */}
      {subjectBarData.length > 0 && (
        <FadeIn delay={0.3}>
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                  <TrendingUp className="h-4 w-4" />
                  Subject Breakdown
                </h3>
                <p className="text-xs text-text-muted">LOS status per subject area</p>
              </div>
              <div className="flex gap-3 text-[10px]">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Mastered</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Review</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-indigo-500" />In Progress</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" />Backlog</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={subjectBarData} barCategoryGap="18%">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" strokeOpacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '12px', fontSize: '12px' }} />
                <Bar dataKey="mastered" stackId="a" fill="#10b981" name="Mastered" />
                <Bar dataKey="review" stackId="a" fill="#f59e0b" name="Review" />
                <Bar dataKey="inProgress" stackId="a" fill="#6366f1" name="In Progress" />
                <Bar dataKey="todo" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="Backlog" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </FadeIn>
      )}

      {/* Per-subject progress bars */}
      <FadeIn delay={0.4}>
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-text-primary">Subject Progress</h3>
          <div className="space-y-4">
            {subjectStats.map((s, i) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.05, duration: 0.4 }}
                className="flex items-center gap-3"
              >
                <div className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-text-primary">{s.name}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-muted">{s.weight}</span>
                      <span className="text-xs font-semibold tabular-nums text-primary-600">{s.pct}%</span>
                      <span className="text-[10px] text-text-muted">({s.mastered}/{s.total})</span>
                    </div>
                  </div>
                  <ProgressBar value={s.pct} className="mt-1" size="sm" />
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      </FadeIn>

      {/* Spaced repetition summary */}
      {reviewStats && (
        <FadeIn delay={0.5}>
          <Card>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary">
              <Clock className="h-4 w-4" />
              Spaced Repetition
            </h3>
            <StaggerContainer className="grid grid-cols-3 gap-4 text-center">
              <StaggerItem>
                <motion.div whileHover={{ scale: 1.05 }} className="rounded-xl bg-surface-tertiary/50 p-4">
                  <p className="text-2xl font-bold text-text-primary"><AnimatedNumber value={reviewStats.totalReviewed} /></p>
                  <p className="text-xs text-text-muted">Total Reviewed</p>
                </motion.div>
              </StaggerItem>
              <StaggerItem>
                <motion.div whileHover={{ scale: 1.05 }} className="rounded-xl bg-amber-50 p-4">
                  <p className="text-2xl font-bold text-amber-600"><AnimatedNumber value={reviewStats.dueCount} /></p>
                  <p className="text-xs text-text-muted">Due Now</p>
                </motion.div>
              </StaggerItem>
              <StaggerItem>
                <motion.div whileHover={{ scale: 1.05 }} className="rounded-xl bg-primary-50 p-4">
                  <p className="text-2xl font-bold text-primary-600"><AnimatedNumber value={reviewStats.upcomingCount} /></p>
                  <p className="text-xs text-text-muted">Due This Week</p>
                </motion.div>
              </StaggerItem>
            </StaggerContainer>
          </Card>
        </FadeIn>
      )}
    </div>
  )
}