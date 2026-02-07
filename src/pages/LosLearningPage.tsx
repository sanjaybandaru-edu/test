import { useEffect, useRef, useCallback, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useLosPage, useUpdateReadingProgress } from '@/hooks/useContent'
import { ContentRenderer } from '@/components/content/ContentRenderer'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Badge } from '@/components/common/Badge'
import { Card } from '@/components/common/Card'
import { ArrowLeft, Clock, BarChart3, Bookmark, X, Bot, CheckCircle2, Loader2, CheckCircle } from 'lucide-react'
import { LosChatPanel } from '@/components/content/LosChatPanel'
import api from '@/config/api'

export default function LosLearningPage() {
  const { pageId } = useParams<{ pageId: string }>()
  const { data: page, isLoading } = useLosPage(pageId)
  const updateProgress = useUpdateReadingProgress()

  const [confidence, setConfidence] = useState(0)
  const [bookmarked, setBookmarked] = useState(false)
  const [bookmarkId, setBookmarkId] = useState<string | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [completed, setCompleted] = useState(false)
  const startTimeRef = useRef(0)
  const lastSaveTimeRef = useRef(0)
  const scrollRef = useRef(0)
  const contentScrollRef = useRef<HTMLDivElement>(null)

  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saving, setSaving] = useState(false)
  const confidenceRef = useRef(confidence)
  const completedRef = useRef(completed)
  const updateRef = useRef(updateProgress)
  const pageIdRef = useRef(pageId)

  // Sync refs in effects (not during render)
  useEffect(() => { confidenceRef.current = confidence }, [confidence])
  useEffect(() => { completedRef.current = completed }, [completed])
  useEffect(() => { updateRef.current = updateProgress }, [updateProgress])
  useEffect(() => { pageIdRef.current = pageId }, [pageId])

  const handleScroll = useCallback(() => {
    if (!contentScrollRef.current) return
    const el = contentScrollRef.current
    const scrollPercent = Math.min(
      100,
      Math.round((el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100),
    )
    scrollRef.current = Math.max(scrollRef.current, scrollPercent)
  }, [])

  const saveProgress = useCallback(() => {
    if (!pageIdRef.current) return
    const now = Date.now()
    const incrementalTime = Math.round((now - lastSaveTimeRef.current) / 1000)
    lastSaveTimeRef.current = now
    if (incrementalTime < 1) return // skip if less than 1 second
    setSaving(true)
    updateRef.current.mutate(
      { pageId: pageIdRef.current, scrollPercent: scrollRef.current, timeSpent: incrementalTime, confidence: confidenceRef.current },
      {
        onSuccess: () => { setLastSaved(new Date()); setSaving(false) },
        onError: () => setSaving(false),
      },
    )
  }, []) // stable — no deps, uses refs

  // Initialize time refs on mount
  useEffect(() => {
    const now = Date.now()
    startTimeRef.current = now
    lastSaveTimeRef.current = now
  }, [])

  // Load existing progress and bookmark state on mount
  useEffect(() => {
    if (!pageId) return
    // Load progress
    api.get(`/api/content/page/${pageId}/progress`).then(r => {
      if (r.data.progress) {
        const p = r.data.progress
        if (p.confidence) setConfidence(p.confidence)
        if (p.scrollPercent >= 100) setCompleted(true)
      }
    }).catch(() => {})
    // Load bookmark
    api.get('/api/annotations/bookmarks').then(r => {
      const bm = r.data.bookmarks?.find((b: { losPageId: string }) => b.losPageId === pageId)
      if (bm) { setBookmarked(true); setBookmarkId(bm.id) }
    }).catch(() => {})
  }, [pageId])

  // Bookmark toggle
  const toggleBookmark = useCallback(async () => {
    if (!pageIdRef.current) return
    try {
      if (bookmarked && bookmarkId) {
        await api.delete(`/api/annotations/bookmarks/${bookmarkId}`)
        setBookmarked(false); setBookmarkId(null)
      } else {
        const r = await api.post('/api/annotations/bookmarks', { losPageId: pageIdRef.current })
        setBookmarked(true); setBookmarkId(r.data.bookmark.id)
      }
    } catch (e) { console.error('Bookmark error:', e) }
  }, [bookmarked, bookmarkId])

  // Mark as complete
  const markComplete = useCallback(() => {
    setCompleted(true)
    scrollRef.current = 100
    if (confidence === 0) setConfidence(3) // default confidence if not set
    saveProgress()
  }, [confidence, saveProgress])

  // Save on confidence change
  useEffect(() => {
    if (confidence > 0) saveProgress() // eslint-disable-line react-hooks/set-state-in-effect
  }, [confidence]) // eslint-disable-line react-hooks/exhaustive-deps

  // Periodic save every 30 seconds
  useEffect(() => {
    const interval = setInterval(saveProgress, 30_000)
    return () => clearInterval(interval)
  }, [saveProgress])

  // Save on tab visibility change and beforeunload
  useEffect(() => {
    const onVisChange = () => { if (document.visibilityState === 'hidden') saveProgress() }
    const onUnload = () => saveProgress()
    document.addEventListener('visibilitychange', onVisChange)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisChange)
      window.removeEventListener('beforeunload', onUnload)
      saveProgress() // save on unmount
    }
  }, [saveProgress])

  if (isLoading) {
    return <LoadingSpinner className="mt-20" text="Loading learning page..." />
  }

  if (!page) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-text-muted">
        <p className="text-lg font-medium">Page not found</p>
        <Link to="/subjects" className="mt-3 text-sm text-primary-600 hover:underline">
          ← Back to subjects
        </Link>
      </div>
    )
  }

  const content = page.content as {
    losTitle?: string
    estimatedTime?: number
    difficulty?: string
    sections?: Array<{ id: string; type: string; [key: string]: unknown }>
  }

  const sections = content.sections ?? []
  const difficultyVariant =
    content.difficulty === 'easy' ? 'success' : content.difficulty === 'hard' ? 'danger' : 'warning'

  return (
    /* Negate parent's p-6 so this page fills the full container */
    <div className="-m-6 flex flex-col" style={{ height: 'calc(100vh - 4rem)' }}>
      {/* Header bar */}
      <div className="flex-shrink-0 border-b border-border bg-surface px-4 py-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to={`/module/${page.moduleId}`}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-tertiary"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0 flex-1">
              <h1 className="text-sm font-bold text-text-primary leading-snug line-clamp-2">
                {content.losTitle ?? page.losTitle}
              </h1>
              <div className="mt-0.5 flex items-center gap-2">
                <Badge variant={difficultyVariant}>{content.difficulty ?? 'medium'}</Badge>
                <span className="flex items-center gap-1 text-xs text-text-muted">
                  <Clock className="h-3 w-3" />
                  ~{content.estimatedTime ?? page.estimatedTime} min
                </span>
                {saving ? (
                  <span className="flex items-center gap-1 text-[10px] text-text-muted animate-pulse">
                    <Loader2 className="h-2.5 w-2.5 animate-spin" /> Saving...
                  </span>
                ) : lastSaved ? (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-600">
                    <CheckCircle2 className="h-2.5 w-2.5" /> Progress saved
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {completed ? (
              <span className="flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle className="h-3.5 w-3.5" /> Completed
              </span>
            ) : (
              <button
                onClick={markComplete}
                className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
              >
                <CheckCircle className="h-3.5 w-3.5" /> Done
              </button>
            )}
            <button
              onClick={toggleBookmark}
              className={`rounded-lg p-2 transition-colors ${
                bookmarked
                  ? 'bg-amber-50 text-amber-600'
                  : 'text-text-muted hover:bg-surface-tertiary'
              }`}
              title={bookmarked ? 'Remove bookmark' : 'Bookmark this LOS'}
            >
              <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={() => setChatOpen(!chatOpen)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                chatOpen
                  ? 'bg-violet-100 text-violet-700 border border-violet-200'
                  : 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm hover:shadow-md'
              }`}
            >
              {chatOpen ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Close</span>
                </>
              ) : (
                <>
                  <Bot className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Ask AI</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Two-column layout: Content + Chat */}
      <div className="flex flex-1 min-h-0">
        {/* Content column — its own scroll container */}
        <div
          ref={contentScrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto overscroll-contain"
        >
          <div className="mx-auto max-w-3xl px-6 py-6">
            <ContentRenderer sections={sections} />

            {/* Confidence rating */}
            <Card className="mt-8 mb-8">
              <div className="flex items-center gap-3">
                <BarChart3 className="h-5 w-5 text-primary-600" />
                <div className="flex-1">
                  <h4 className="font-semibold text-text-primary">How confident are you?</h4>
                  <p className="text-sm text-text-secondary">Rate your understanding of this LOS.</p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    onClick={() => setConfidence(level)}
                    className={`flex-1 rounded-lg border py-2 text-sm font-semibold transition-colors ${
                      confidence >= level
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-border text-text-muted hover:border-primary-300'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-text-muted">
                <span>Not confident</span>
                <span>Very confident</span>
              </div>
            </Card>
          </div>
        </div>

        {/* Chat column — its own scroll container, completely independent */}
        {chatOpen && (
          <LosChatPanel
            losPageId={page.id}
            losTitle={content.losTitle ?? page.losTitle}
            moduleId={page.moduleId}
            isOpen={chatOpen}
            onToggle={() => setChatOpen(false)}
          />
        )}
      </div>
    </div>
  )
}