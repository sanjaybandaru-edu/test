import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '@/config/api'
import { useModuleGenerationStatus, useModulePages, useTriggerGeneration } from '@/hooks/useContent'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Card } from '@/components/common/Card'
import { Badge } from '@/components/common/Badge'
import { ProgressBar } from '@/components/common/ProgressBar'
import {
  ArrowLeft,
  FileText,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Clock,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'

interface ModuleDetail {
  id: string
  folderName: string
  subjectName: string
  moduleNumber: number
  moduleTitle: string
  relativePdfPath: string
  pdfPath: string
  outcomes: string[]
}

export default function ModulePage() {
  const { moduleId } = useParams<{ moduleId: string }>()

  const { data: module, isLoading: moduleLoading } = useQuery({
    queryKey: ['module-detail', moduleId],
    queryFn: async () => {
      const { data } = await api.get<{ module: ModuleDetail }>(`/api/modules/${moduleId}`)
      return data.module
    },
    enabled: !!moduleId,
  })

  const { data: genStatus, isLoading: statusLoading } = useModuleGenerationStatus(moduleId)
  const { data: pages = [] } = useModulePages(moduleId)
  const triggerGen = useTriggerGeneration()

  if (moduleLoading || statusLoading) {
    return <LoadingSpinner className="mt-20" text="Loading module..." />
  }

  if (!module) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-text-muted">
        <AlertCircle className="mb-3 h-12 w-12" />
        <p className="text-lg font-medium">Module not found</p>
        <Link to="/subjects" className="mt-3 text-sm text-primary-600 hover:underline">
          ← Back to subjects
        </Link>
      </div>
    )
  }

  const status = genStatus?.status ?? 'not_generated'
  const isGenerating = status === 'generating'
  const isGenerated = status === 'generated' || status === 'partial'

  function handleGenerate() {
    if (moduleId) {
      triggerGen.mutate(moduleId)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Link
          to="/subjects"
          className="mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-tertiary"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="flex-1">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wide">
            {module.subjectName}
          </p>
          <h1 className="text-2xl font-bold text-text-primary">
            Module {module.moduleNumber}: {module.moduleTitle}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {module.outcomes.length} Learning Outcomes
          </p>
        </div>
        <a
          href={module.pdfPath}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-tertiary"
        >
          <ExternalLink className="h-4 w-4" />
          PDF
        </a>
      </div>

      {/* Generation status card */}
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {status === 'not_generated' && (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-text-primary">AI Content Not Yet Generated</p>
                  <p className="text-sm text-text-secondary">
                    Generate rich learning pages for all {module.outcomes.length} LOS in this module.
                  </p>
                </div>
              </>
            )}
            {isGenerating && (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
                <div>
                  <p className="font-medium text-text-primary">Generating Content...</p>
                  <p className="text-sm text-text-secondary">
                    AI is processing the PDF. This may take a few minutes.
                  </p>
                </div>
              </>
            )}
            {isGenerated && (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-text-primary">
                    Content Generated ({genStatus?.pageCount ?? pages.length}/{module.outcomes.length} pages)
                  </p>
                  <p className="text-sm text-text-secondary">
                    {status === 'partial' ? 'Some pages failed — you can retry.' : 'All LOS pages ready.'}
                  </p>
                </div>
              </>
            )}
            {status === 'error' && (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-text-primary">Generation Failed</p>
                  <p className="text-sm text-red-600">{genStatus?.errorMessage ?? 'Unknown error'}</p>
                </div>
              </>
            )}
          </div>

          {(status === 'not_generated' || status === 'error' || status === 'partial') && (
            <button
              onClick={handleGenerate}
              disabled={triggerGen.isPending}
              className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {status === 'not_generated' ? 'Generate' : 'Retry'}
            </button>
          )}
        </div>

        {isGenerating && (
          <div className="mt-4">
            <ProgressBar value={pages.length > 0 ? Math.round((pages.length / module.outcomes.length) * 100) : 10} />
          </div>
        )}
      </Card>

      {/* LOS outcomes */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-text-primary">Learning Outcomes</h2>
        <div className="space-y-2">
          {module.outcomes.map((outcome, idx) => {
            const page = pages.find((p) => p.losIndex === idx)
            const hasPage = !!page

            return (
              <div key={idx}>
                {hasPage ? (
                  <Link to={`/learn/${page.id}`}>
                    <Card className="transition-colors hover:border-primary-400">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-text-primary">{outcome}</p>
                          <div className="mt-0.5 flex items-center gap-2">
                            <Badge variant="success">Ready</Badge>
                            <span className="flex items-center gap-1 text-xs text-text-muted">
                              <Clock className="h-3 w-3" />
                              ~{page.estimatedTime} min
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-5 w-5 text-text-muted" />
                      </div>
                    </Card>
                  </Link>
                ) : (
                  <Card>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-surface-tertiary text-text-muted">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-text-primary">{outcome}</p>
                        <Badge variant="default">
                          {isGenerating ? 'Generating...' : 'Not generated'}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}