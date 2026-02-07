import { motion } from 'framer-motion'
import {
  ResponsiveContainer,
  RadialBarChart,
  RadialBar,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { ProgressBar } from '@/components/common/ProgressBar'
import {
  AnimatedCard,
  FadeIn,
  StaggerContainer,
  StaggerItem,
  AnimatedNumber,
} from '@/components/common/AnimatedComponents'
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  TrendingUp,
  Zap,
  ArrowUpRight,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useStats, useLosItems } from '@/hooks/useProgress'
import { useAuthStore } from '@/stores/authStore'
import { LEVELS } from '@/config/constants'
import { Link } from 'react-router-dom'
import api from '@/config/api'

const SUBJECT_COLORS = [
  '#6366f1', '#10b981', '#8b5cf6', '#f59e0b', '#f43f5e',
  '#06b6d4', '#4f46e5', '#14b8a6', '#f97316', '#d946ef',
]

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useStats()
  const { data: items = [], isLoading: itemsLoading } = useLosItems()
  const user = useAuthStore((s) => s.user)

  // Fetch real analytics data for activity chart (must be before early return)
  const { data: analyticsData } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: async () => {
      const { data } = await api.get<{ activity: Array<{ date: string; minutes: number }> }>('/api/analytics/overview')
      return data
    },
    staleTime: 5 * 60 * 1000,
  })

  const loading = statsLoading || itemsLoading

  if (loading) {
    return <LoadingSpinner className="mt-20" text="Loading dashboard..." />
  }

  const examDate = user?.examDate
  const now = new Date()
  const daysToExam = examDate
    ? Math.ceil((new Date(`${examDate}T00:00:00`).getTime() - now.getTime()) / 86400000)
    : null

  const levelStats = LEVELS.map((level) => {
    const total = items.filter((i) => i.level === level).length
    const mastered = items.filter((i) => i.level === level && i.status === 'mastered').length
    return { level, total, mastered, percent: total === 0 ? 0 : Math.round((mastered / total) * 100) }
  })

  const topicSet = new Set(items.map((i) => i.topic))
  const topicStats = Array.from(topicSet)
    .sort()
    .map((topic, idx) => {
      const total = items.filter((i) => i.topic === topic).length
      const mastered = items.filter((i) => i.topic === topic && i.status === 'mastered').length
      const inProgress = items.filter((i) => i.topic === topic && i.status === 'in_progress').length
      return {
        topic,
        total,
        mastered,
        inProgress,
        notStarted: total - mastered - inProgress,
        percent: total === 0 ? 0 : Math.round((mastered / total) * 100),
        color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
      }
    })

  // Radial chart data for overall completion
  const completionRate = stats?.completionRate ?? 0
  const radialData = [
    { name: 'Completion', value: completionRate, fill: '#6366f1' },
  ]

  // Study activity from real data (last 7 days)
  const activityData = (analyticsData?.activity ?? []).slice(-7).map((a) => {
    const d = new Date(a.date + 'T00:00:00')
    return {
      day: d.toLocaleDateString('en', { weekday: 'short' }),
      los: 0,
      minutes: a.minutes,
    }
  })

  // If no real data, show empty chart
  if (activityData.length === 0) {
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      activityData.push({ day: d.toLocaleDateString('en', { weekday: 'short' }), los: 0, minutes: 0 })
    }
  }

  // Pie chart for status distribution
  const statusData = [
    { name: 'Mastered', value: stats?.mastered ?? 0, color: '#10b981' },
    { name: 'In Progress', value: (stats?.total ?? 0) - (stats?.mastered ?? 0) - (stats?.dueSoon ?? 0), color: '#6366f1' },
    { name: 'Not Started', value: stats?.dueSoon ?? 0, color: '#94a3b8' },
  ].filter((d) => d.value > 0)

  // Bar chart data for subjects
  const subjectBarData = topicStats.map((s) => ({
    name: s.topic.length > 12 ? s.topic.slice(0, 12) + '…' : s.topic,
    mastered: s.mastered,
    inProgress: s.inProgress,
    notStarted: s.notStarted,
  }))

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <FadeIn direction="up">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              Welcome back{user ? `, ${user.name}` : ''} 👋
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              Here's your study progress at a glance.
            </p>
          </div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            <Link
              to="/subjects"
              className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary-500 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-500/20 transition-all hover:shadow-lg hover:shadow-primary-500/30 sm:flex"
            >
              Continue Studying
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </motion.div>
        </div>
      </FadeIn>

      {/* Primary stats — gradient cards with stagger */}
      <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 p-5 text-white shadow-lg shadow-primary-500/20"
          >
            <motion.div
              className="absolute -right-3 -top-3 h-20 w-20 rounded-full bg-white/10"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
            <div className="relative">
              <div className="flex items-center gap-3">
                <motion.div
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm"
                  whileHover={{ rotate: 10 }}
                >
                  <BookOpen className="h-5 w-5" />
                </motion.div>
                <div>
                  <p className="text-sm font-medium text-white/70">Total LOS</p>
                  <p className="text-2xl font-bold"><AnimatedNumber value={stats?.total ?? 0} /></p>
                </div>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20"
          >
            <motion.div
              className="absolute -right-3 -top-3 h-20 w-20 rounded-full bg-white/10"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
            />
            <div className="relative flex items-center gap-3">
              <motion.div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm" whileHover={{ rotate: 10 }}>
                <CheckCircle2 className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-sm font-medium text-white/70">Mastered</p>
                <p className="text-2xl font-bold"><AnimatedNumber value={stats?.mastered ?? 0} /></p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg shadow-amber-500/20"
          >
            <motion.div
              className="absolute -right-3 -top-3 h-20 w-20 rounded-full bg-white/10"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            />
            <div className="relative flex items-center gap-3">
              <motion.div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm" whileHover={{ rotate: 10 }}>
                <Clock className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-sm font-medium text-white/70">Due in 7 days</p>
                <p className="text-2xl font-bold"><AnimatedNumber value={stats?.dueSoon ?? 0} /></p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 to-violet-700 p-5 text-white shadow-lg shadow-purple-500/20"
          >
            <motion.div
              className="absolute -right-3 -top-3 h-20 w-20 rounded-full bg-white/10"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
            />
            <div className="relative flex items-center gap-3">
              <motion.div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm" whileHover={{ rotate: 10 }}>
                <TrendingUp className="h-5 w-5" />
              </motion.div>
              <div>
                <p className="text-sm font-medium text-white/70">Completion</p>
                <p className="text-2xl font-bold"><AnimatedNumber value={completionRate} />%</p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerContainer>

      {/* Charts row: Radial completion + Study Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Radial completion chart */}
        <AnimatedCard delay={0.2} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
          <h3 className="mb-1 text-lg font-semibold text-text-primary">Overall Progress</h3>
          <p className="mb-4 text-xs text-text-muted">Your total mastery level</p>
          <div className="relative mx-auto h-48 w-48">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="70%"
                outerRadius="100%"
                barSize={12}
                data={radialData}
                startAngle={90}
                endAngle={-270}
              >
                <RadialBar
                  dataKey="value"
                  cornerRadius={10}
                  background={{ fill: 'var(--color-surface-tertiary)' }}
                />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                className="text-3xl font-bold text-text-primary"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5, type: 'spring', stiffness: 200 }}
              >
                {completionRate}%
              </motion.span>
              <span className="text-xs text-text-muted">mastered</span>
            </div>
          </div>
        </AnimatedCard>

        {/* Study Activity area chart */}
        <AnimatedCard delay={0.3} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-text-primary">Study Activity</h3>
              <p className="text-xs text-text-muted">LOS covered per day (last 7 days)</p>
            </div>
            <div className="flex gap-3">
              <div className="flex items-center gap-1.5 text-xs text-text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-primary-500" />
                LOS
              </div>
              <div className="flex items-center gap-1.5 text-xs text-text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
                Minutes
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={activityData}>
              <defs>
                <linearGradient id="gradLos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradMin" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" strokeOpacity={0.3} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Area type="monotone" dataKey="los" stroke="#6366f1" fill="url(#gradLos)" strokeWidth={2.5} />
              <Area type="monotone" dataKey="minutes" stroke="#a855f7" fill="url(#gradMin)" strokeWidth={2} strokeDasharray="4 4" />
            </AreaChart>
          </ResponsiveContainer>
        </AnimatedCard>
      </div>

      {/* Secondary row: Streak + Exam + Status Pie */}
      <StaggerContainer className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StaggerItem>
          <motion.div whileHover={{ y: -3 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <motion.div
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-red-100 text-orange-500"
                animate={{ rotate: [0, -5, 5, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Flame className="h-6 w-6" />
              </motion.div>
              <div>
                <p className="text-sm font-medium text-text-secondary">Study Streak</p>
                <p className="text-2xl font-bold text-text-primary">
                  <AnimatedNumber value={stats?.studyStreak ?? 0} /> <span className="text-base font-medium text-text-muted">days</span>
                </p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div whileHover={{ y: -3 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <motion.div
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-100 to-purple-100 text-primary-600"
                whileHover={{ scale: 1.1 }}
              >
                {daysToExam !== null && daysToExam >= 0 ? <Target className="h-6 w-6" /> : <Zap className="h-6 w-6" />}
              </motion.div>
              <div>
                <p className="text-sm font-medium text-text-secondary">Exam Countdown</p>
                <p className="text-2xl font-bold text-text-primary">
                  {daysToExam !== null
                    ? daysToExam >= 0
                      ? <><AnimatedNumber value={daysToExam} /> <span className="text-base font-medium text-text-muted">days</span></>
                      : 'Passed'
                    : <span className="text-base text-text-muted">Set date</span>}
                </p>
              </div>
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div whileHover={{ y: -3 }} className="rounded-2xl border border-border/50 bg-surface p-5 shadow-sm">
            <h3 className="mb-2 text-sm font-semibold text-text-primary">Status Distribution</h3>
            <div className="flex items-center gap-3">
              <div className="h-24 w-24">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={24}
                      outerRadius={40}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {statusData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {statusData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                    <span className="text-[11px] text-text-muted">{d.name}: {d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerContainer>

      {/* Subject progress bar chart */}
      {subjectBarData.length > 0 && (
        <FadeIn delay={0.3}>
          <Card>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-text-primary">Subject Breakdown</h3>
                <p className="text-xs text-text-muted">LOS status per subject</p>
              </div>
              <Link to="/subjects" className="text-xs font-semibold text-primary-600 transition-colors hover:text-primary-700">
                View all →
              </Link>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={subjectBarData} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" strokeOpacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="mastered" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name="Mastered" />
                <Bar dataKey="inProgress" stackId="a" fill="#6366f1" name="In Progress" />
                <Bar dataKey="notStarted" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="Not Started" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </FadeIn>
      )}

      {/* Level progress with animated bars */}
      <FadeIn delay={0.4}>
        <Card>
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-text-primary">Progress by Level</h3>
            <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-600">
              {LEVELS.length} levels
            </span>
          </div>
          <div className="space-y-5">
            {levelStats.map((s, i) => (
              <motion.div
                key={s.level}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1, duration: 0.4 }}
              >
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium text-text-primary">{s.level}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold tabular-nums text-primary-600">{s.percent}%</span>
                    <span className="text-xs text-text-muted">({s.mastered}/{s.total})</span>
                  </div>
                </div>
                <ProgressBar value={s.percent} />
              </motion.div>
            ))}
          </div>
        </Card>
      </FadeIn>

      {/* Topic grid cards */}
      {topicStats.length > 0 && (
        <FadeIn delay={0.5}>
          <Card>
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-text-primary">Progress by Subject</h3>
              <Link to="/subjects" className="text-xs font-semibold text-primary-600 transition-colors hover:text-primary-700">
                View all →
              </Link>
            </div>
            <StaggerContainer className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {topicStats.map((s) => (
                <StaggerItem key={s.topic}>
                  <motion.div
                    whileHover={{ scale: 1.02, borderColor: 'var(--color-primary-200)' }}
                    className="rounded-xl border border-border/50 bg-surface-tertiary/30 p-4 transition-shadow hover:shadow-sm"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="text-sm font-semibold text-text-primary">{s.topic}</span>
                      </div>
                      <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-primary-600">
                        {s.percent}%
                      </span>
                    </div>
                    <ProgressBar value={s.percent} size="sm" />
                    <p className="mt-2 text-xs text-text-muted">
                      {s.mastered} of {s.total} mastered
                    </p>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </Card>
        </FadeIn>
      )}
    </div>
  )
}