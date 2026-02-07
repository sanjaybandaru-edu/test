import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { ProgressBar } from '@/components/common/ProgressBar'
import { FadeIn, AnimatedCard } from '@/components/common/AnimatedComponents'
import { AlertTriangle, ChevronRight, Shield, TrendingDown } from 'lucide-react'
import { ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Tooltip } from 'recharts'

interface RiskyLos {
  losPageId: string; losTitle: string; moduleId: string; confidence: number
  scrollPercent: number; timeSpentMin: number; reviewOverdueDays: number; riskScore: number
}
interface TopicRadar { topic: string; avgRisk: number; losCount: number; mistakeCount: number; weight: number }
interface WeaknessData { topRiskyLos: RiskyLos[]; topicRadar: TopicRadar[]; quizAccuracy: number | null }

export default function WeaknessRadarPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['weakness-radar'],
    queryFn: async () => { const { data } = await api.get<WeaknessData>('/api/study-plan/weakness-radar'); return data },
  })

  if (isLoading) return <LoadingSpinner className="mt-20" text="Analyzing weaknesses..." />

  const radarData = (data?.topicRadar ?? []).map(t => ({
    topic: t.topic.length > 18 ? t.topic.slice(0, 18) + '…' : t.topic,
    risk: t.avgRisk,
    weight: t.weight * 5,
  }))

  return (
    <div className="space-y-6">
      <FadeIn direction="up">
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
          <Shield className="h-6 w-6 text-red-500" /> Weakness Radar
        </h1>
        <p className="text-sm text-text-secondary">Your riskiest LOS scored by confidence, time, quiz accuracy, and review delays</p>
      </FadeIn>

      {data?.quizAccuracy !== null && (
        <Card className="flex items-center gap-3 py-3 px-4">
          <TrendingDown className="h-5 w-5 text-text-muted" />
          <span className="text-sm text-text-secondary">Overall quiz accuracy</span>
          <span className="ml-auto text-lg font-bold text-primary-600">{data?.quizAccuracy}%</span>
        </Card>
      )}

      {radarData.length > 2 && (
        <AnimatedCard delay={0.2}>
          <Card>
            <h3 className="text-sm font-semibold text-text-primary mb-2">Topic Risk Map</h3>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--color-border)" />
                <PolarAngleAxis dataKey="topic" tick={{ fontSize: 9, fill: 'var(--color-text-muted)' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar name="Risk" dataKey="risk" stroke="#ef4444" fill="#ef4444" fillOpacity={0.2} strokeWidth={2} />
                <Radar name="Exam Weight" dataKey="weight" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} strokeWidth={1} strokeDasharray="4 4" />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </Card>
        </AnimatedCard>
      )}

      <FadeIn delay={0.3}>
        <h2 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-500" /> Top 10 Risky LOS
        </h2>
        <div className="space-y-2">
          {(data?.topRiskyLos ?? []).map((los, i) => (
            <AnimatedCard key={los.losPageId} delay={0.3 + i * 0.04}>
              <div className="rounded-xl border border-border bg-surface p-4 flex items-center gap-3">
                <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  los.riskScore >= 70 ? 'bg-red-100 text-red-700' : los.riskScore >= 40 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {los.riskScore}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text-primary line-clamp-1">{los.losTitle}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant={los.confidence <= 2 ? 'danger' : 'warning'}>Conf: {los.confidence}/5</Badge>
                    <span className="text-xs text-text-muted">{los.scrollPercent}% read · {los.timeSpentMin}m spent</span>
                    {los.reviewOverdueDays > 0 && (
                      <span className="text-xs text-red-500">{los.reviewOverdueDays}d overdue</span>
                    )}
                  </div>
                </div>
                <Link to={`/learn/${los.losPageId}`} className="flex h-7 w-7 items-center justify-center rounded-lg border border-border hover:bg-surface-tertiary">
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </AnimatedCard>
          ))}
        </div>
      </FadeIn>

      {(data?.topicRadar ?? []).length > 0 && (
        <FadeIn delay={0.5}>
          <Card>
            <h3 className="text-sm font-semibold text-text-primary mb-3">Topic Breakdown</h3>
            <div className="space-y-3">
              {data!.topicRadar.map(t => (
                <div key={t.topic}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-text-primary font-medium">{t.topic}</span>
                    <span className="text-text-muted">Risk: {t.avgRisk} · {t.losCount} LOS · {t.mistakeCount} mistakes</span>
                  </div>
                  <ProgressBar value={100 - t.avgRisk} size="sm" />
                </div>
              ))}
            </div>
          </Card>
        </FadeIn>
      )}
    </div>
  )
}