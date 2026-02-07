import { useState, useEffect, useCallback, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '@/config/api'
import { useModules } from '@/hooks/useProgress'
import { useToast } from '@/components/common/Toast'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { Badge } from '@/components/common/Badge'
import {
  Brain,
  Check,
  X,
  RotateCcw,
  Trophy,
  Flag,
  Timer,
  TimerOff,
  ChevronRight,
  ChevronLeft,
  BarChart3,
  AlertTriangle,
  Star,
  Zap,
} from 'lucide-react'

interface QuizQuestion {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
  difficulty?: string
}

type QuizMode = 'setup' | 'active' | 'results'
type ConfidenceLevel = 0 | 1 | 2 | 3

const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  0: 'Not set',
  1: 'Guessing',
  2: 'Somewhat sure',
  3: 'Very confident',
}

const CONFIDENCE_COLORS: Record<ConfidenceLevel, string> = {
  0: 'text-text-muted',
  1: 'text-red-500',
  2: 'text-amber-500',
  3: 'text-emerald-500',
}

export default function QuizPage() {
  const { data: modules = [] } = useModules()
  const toast = useToast()

  // Setup state
  const [selectedModule, setSelectedModule] = useState('')
  const [questionCount, setQuestionCount] = useState(5)
  const [timedMode, setTimedMode] = useState(false)
  const [timePerQuestion, setTimePerQuestion] = useState(60) // seconds

  // Quiz state
  const [mode, setMode] = useState<QuizMode>('setup')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<(number | null)[]>([])
  const [flagged, setFlagged] = useState<Set<number>>(new Set())
  const [confidence, setConfidence] = useState<ConfidenceLevel[]>([])
  const [retryWrongOnly, setRetryWrongOnly] = useState(false)

  // Timer state
  const [timeLeft, setTimeLeft] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const generateQuiz = useMutation({
    mutationFn: async (moduleId: string) => {
      const { data } = await api.post('/api/ai/study-pack', {
        moduleId,
        questionCount,
      })
      return data.studyPack?.questions as QuizQuestion[] ?? []
    },
    onSuccess: (qs) => {
      setQuestions(qs)
      setCurrentIdx(0)
      setSelected(null)
      setAnswers(new Array(qs.length).fill(null))
      setFlagged(new Set())
      setConfidence(new Array(qs.length).fill(0) as ConfidenceLevel[])
      setRetryWrongOnly(false)
      setMode('active')
      if (timedMode) setTimeLeft(timePerQuestion)
    },
  })

  const saveAttempt = useMutation({
    mutationFn: async ({ score, total }: { score: number; total: number }) => {
      await api.post('/api/quiz-attempts', {
        moduleId: selectedModule,
        score,
        total,
      })
    },
  })

  const saveMistake = useMutation({
    mutationFn: async (mistake: { question: string; userAnswer: string; correctAnswer: string; explanation: string }) => {
      const mod = modules.find(m => m.id === selectedModule)
      await api.post('/api/mistakes', {
        ...mistake,
        moduleId: selectedModule,
        topic: mod?.subjectName ?? '',
      })
    },
  })

  // Timer effect
  useEffect(() => {
    if (timedMode && mode === 'active' && selected === null && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            // Auto-submit with no answer
            handleSelect(-1)
            return 0
          }
          return prev - 1
        })
      }, 1000)
      return () => { if (timerRef.current) clearInterval(timerRef.current) }
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timedMode, mode, currentIdx, selected, timeLeft])

  function handleStart() {
    if (!selectedModule) return
    generateQuiz.mutate(selectedModule)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  function handleSelect(idx: number) {
    if (selected !== null) return
    setSelected(idx === -1 ? null : idx)
    const newAnswers = [...answers]
    newAnswers[currentIdx] = idx === -1 ? null : idx
    setAnswers(newAnswers)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  function handleSetConfidence(level: ConfidenceLevel) {
    const newConf = [...confidence] as ConfidenceLevel[]
    newConf[currentIdx] = level
    setConfidence(newConf)
  }

  function handleNext() {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(currentIdx + 1)
      setSelected(answers[currentIdx + 1] ?? null)
      if (timedMode && answers[currentIdx + 1] === null && answers[currentIdx + 1] === undefined) {
        setTimeLeft(timePerQuestion)
      }
    } else {
      finishQuiz()
    }
  }

  function handlePrev() {
    if (currentIdx > 0) {
      setCurrentIdx(currentIdx - 1)
      setSelected(answers[currentIdx - 1] ?? null)
    }
  }

  function handleJumpTo(idx: number) {
    setCurrentIdx(idx)
    setSelected(answers[idx] ?? null)
    if (timedMode && answers[idx] === null) {
      setTimeLeft(timePerQuestion)
    }
  }

  function toggleFlag() {
    setFlagged((prev) => {
      const next = new Set(prev)
      if (next.has(currentIdx)) next.delete(currentIdx)
      else next.add(currentIdx)
      return next
    })
  }

  function finishQuiz() {
    const score = answers.reduce<number>(
      (sum, ans, i) => sum + (ans === questions[i].correctIndex ? 1 : 0),
      0,
    )
    saveAttempt.mutate({ score, total: questions.length })

    // Auto-save wrong answers to mistake journal
    answers.forEach((ans, i) => {
      if (ans !== questions[i].correctIndex) {
        saveMistake.mutate({
          question: questions[i].question,
          userAnswer: ans !== null ? questions[i].options[ans] : '(no answer)',
          correctAnswer: questions[i].options[questions[i].correctIndex],
          explanation: questions[i].explanation,
        })
      }
    })

    setMode('results')
    toast.success(`Quiz completed! ${score}/${questions.length} correct`)
  }

  function handleRestart() {
    setMode('setup')
    setQuestions([])
    setCurrentIdx(0)
    setSelected(null)
    setAnswers([])
    setFlagged(new Set())
    setConfidence([])
    setRetryWrongOnly(false)
  }

  const handleRetryWrong = useCallback(() => {
    const wrongIndices = answers
      .map((ans, i) => (ans !== questions[i].correctIndex ? i : -1))
      .filter((i) => i !== -1)

    if (wrongIndices.length === 0) {
      toast.info('No wrong answers to retry!')
      return
    }

    const wrongQuestions = wrongIndices.map((i) => questions[i])
    setQuestions(wrongQuestions)
    setCurrentIdx(0)
    setSelected(null)
    setAnswers(new Array(wrongQuestions.length).fill(null))
    setFlagged(new Set())
    setConfidence(new Array(wrongQuestions.length).fill(0) as ConfidenceLevel[])
    setRetryWrongOnly(true)
    setMode('active')
    if (timedMode) setTimeLeft(timePerQuestion)
  }, [answers, questions, timedMode, timePerQuestion, toast])

  // ========== SETUP SCREEN ==========
  if (mode === 'setup' && !generateQuiz.isPending) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 text-white shadow-md">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Quiz Mode</h1>
            <p className="text-sm text-text-secondary">
              AI-powered CFA practice questions with smart features.
            </p>
          </div>
        </div>

        <Card>
          <div className="space-y-5">
            {/* Module selection */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Select Module
              </label>
              <select
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="w-full rounded-xl border border-border bg-surface-secondary px-3 py-2.5 text-sm text-text-primary focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 outline-none"
              >
                <option value="">Choose module...</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.subjectName} — Module {m.moduleNumber}: {m.moduleTitle}
                  </option>
                ))}
              </select>
            </div>

            {/* Question count */}
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Number of Questions
              </label>
              <div className="flex gap-2">
                {[3, 5, 10, 15].map((n) => (
                  <button
                    key={n}
                    onClick={() => setQuestionCount(n)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                      questionCount === n
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'bg-surface-tertiary text-text-secondary hover:bg-surface-secondary'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Timed mode toggle */}
            <div className="flex items-center justify-between rounded-xl border border-border p-3">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-text-muted" />
                <div>
                  <p className="text-sm font-medium text-text-primary">Timed Mode</p>
                  <p className="text-xs text-text-muted">Countdown per question</p>
                </div>
              </div>
              <button
                onClick={() => setTimedMode(!timedMode)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  timedMode ? 'bg-primary-600' : 'bg-surface-tertiary'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                    timedMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {timedMode && (
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  Seconds per question
                </label>
                <div className="flex gap-2">
                  {[30, 45, 60, 90, 120].map((s) => (
                    <button
                      key={s}
                      onClick={() => setTimePerQuestion(s)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                        timePerQuestion === s
                          ? 'bg-primary-100 text-primary-700 border border-primary-300'
                          : 'bg-surface-tertiary text-text-secondary hover:bg-surface-secondary'
                      }`}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={handleStart}
              disabled={!selectedModule}
              className="w-full rounded-xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <Zap className="h-4 w-4" />
              Start Quiz ({questionCount} Questions)
            </button>
          </div>
        </Card>
      </div>
    )
  }

  if (generateQuiz.isPending) {
    return <LoadingSpinner className="mt-20" text="Generating quiz questions..." />
  }

  // ========== RESULTS SCREEN ==========
  if (mode === 'results') {
    const score = answers.reduce<number>(
      (sum, ans, i) => sum + (ans === questions[i].correctIndex ? 1 : 0),
      0,
    )
    const pct = Math.round((score / questions.length) * 100)
    const wrongCount = questions.length - score
    const flaggedCount = flagged.size
    const avgConfidence = confidence.length > 0
      ? (confidence.reduce<number>((s, c) => s + c, 0) / confidence.length).toFixed(1)
      : '0'

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="text-center">
          <Trophy className={`mx-auto mb-3 h-16 w-16 ${pct >= 80 ? 'text-amber-500' : pct >= 60 ? 'text-primary-600' : 'text-text-muted'}`} />
          <h2 className="text-3xl font-bold text-text-primary">{score}/{questions.length}</h2>
          <p className="text-lg text-text-secondary">{pct}% correct</p>
          <p className="mt-1 text-sm text-text-muted">
            {pct >= 80 ? 'Excellent work!' : pct >= 60 ? 'Good progress, keep reviewing.' : 'More practice needed.'}
          </p>

          {/* Stats row */}
          <div className="mt-4 flex items-center justify-center gap-6 text-xs text-text-muted">
            {flaggedCount > 0 && (
              <span className="flex items-center gap-1">
                <Flag className="h-3 w-3 text-amber-500" /> {flaggedCount} flagged
              </span>
            )}
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3" /> Avg confidence: {avgConfidence}/3
            </span>
            {retryWrongOnly && (
              <span className="flex items-center gap-1">
                <AlertTriangle className="h-3 w-3 text-amber-500" /> Retry mode
              </span>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              onClick={handleRestart}
              className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              <RotateCcw className="h-4 w-4" />
              New Quiz
            </button>
            {wrongCount > 0 && (
              <button
                onClick={handleRetryWrong}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100"
              >
                <AlertTriangle className="h-4 w-4" />
                Retry Wrong ({wrongCount})
              </button>
            )}
          </div>
        </Card>

        {/* Review answers */}
        <div className="space-y-3">
          {questions.map((q, i) => {
            const correct = answers[i] === q.correctIndex
            const isFlagged = flagged.has(i)
            return (
              <Card key={i}>
                <div className="flex items-start gap-2">
                  {correct ? (
                    <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600" />
                  ) : (
                    <X className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
                  )}
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-text-primary">Q{i + 1}: {q.question}</p>
                      {isFlagged && <Flag className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      Your answer: {answers[i] !== null ? q.options[answers[i]!] : '(no answer)'} | Correct: {q.options[q.correctIndex]}
                    </p>
                    {confidence[i] > 0 && (
                      <p className={`mt-0.5 text-[10px] ${CONFIDENCE_COLORS[confidence[i]]}`}>
                        Confidence: {CONFIDENCE_LABELS[confidence[i]]}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-text-secondary">{q.explanation}</p>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      </div>
    )
  }

  // ========== ACTIVE QUIZ ==========
  const currentQ = questions[currentIdx]
  const isFlagged = flagged.has(currentIdx)
  const timerPct = timedMode ? (timeLeft / timePerQuestion) * 100 : 100

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Header with progress + timer */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary-600" />
          <h1 className="text-lg font-bold text-text-primary">Quiz</h1>
          {retryWrongOnly && <Badge variant="warning">Retry Wrong</Badge>}
        </div>
        <div className="flex items-center gap-3">
          {timedMode && (
            <div className="flex items-center gap-1.5">
              {timeLeft <= 10 ? (
                <TimerOff className="h-4 w-4 text-red-500 animate-pulse" />
              ) : (
                <Timer className="h-4 w-4 text-text-muted" />
              )}
              <span className={`text-sm font-mono font-bold tabular-nums ${
                timeLeft <= 10 ? 'text-red-500' : 'text-text-secondary'
              }`}>
                {timeLeft}s
              </span>
            </div>
          )}
          <Badge variant="info">
            {currentIdx + 1} / {questions.length}
          </Badge>
        </div>
      </div>

      {/* Timer progress bar */}
      {timedMode && (
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-tertiary">
          <div
            className={`h-full rounded-full transition-all duration-1000 ${
              timeLeft <= 10 ? 'bg-red-500' : timeLeft <= 20 ? 'bg-amber-500' : 'bg-primary-500'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      )}

      {/* Question navigation dots */}
      <div className="flex items-center gap-1 flex-wrap">
        {questions.map((_, i) => {
          const answered = answers[i] !== null && answers[i] !== undefined
          const isCorrect = answered && answers[i] === questions[i].correctIndex
          const isWrong = answered && answers[i] !== questions[i].correctIndex
          const isCurrent = i === currentIdx
          const qFlagged = flagged.has(i)

          return (
            <button
              key={i}
              onClick={() => handleJumpTo(i)}
              className={`relative flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold transition-all ${
                isCurrent
                  ? 'bg-primary-600 text-white ring-2 ring-primary-300'
                  : isCorrect
                    ? 'bg-emerald-100 text-emerald-700'
                    : isWrong
                      ? 'bg-red-100 text-red-700'
                      : answered
                        ? 'bg-surface-tertiary text-text-secondary'
                        : 'bg-surface text-text-muted border border-border'
              }`}
            >
              {i + 1}
              {qFlagged && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-400" />
              )}
            </button>
          )
        })}
      </div>

      {/* Question card */}
      <Card>
        <div className="flex items-start justify-between mb-4">
          <p className="text-sm font-medium text-text-primary flex-1">{currentQ.question}</p>
          <button
            onClick={toggleFlag}
            className={`ml-2 flex-shrink-0 rounded-lg p-1.5 transition-colors ${
              isFlagged
                ? 'bg-amber-100 text-amber-600'
                : 'text-text-muted hover:bg-surface-tertiary hover:text-amber-500'
            }`}
            title={isFlagged ? 'Unflag question' : 'Flag for review'}
          >
            <Flag className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          {currentQ.options.map((option, idx) => {
            let style = 'border-border hover:border-primary-400 cursor-pointer'
            if (selected !== null) {
              if (idx === currentQ.correctIndex) style = 'border-emerald-400 bg-emerald-50'
              else if (idx === selected) style = 'border-red-400 bg-red-50'
              else style = 'border-border opacity-60'
            }

            return (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                disabled={selected !== null}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left text-sm transition-all ${style}`}
              >
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="flex-1">{option.replace(/^[A-D]\.\s*/, '')}</span>
              </button>
            )
          })}
        </div>

        {/* Explanation after answer */}
        {selected !== null && (
          <div className={`mt-3 rounded-xl p-3 ${selected === currentQ.correctIndex ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'}`}>
            <p className="text-sm text-text-secondary">{currentQ.explanation}</p>
          </div>
        )}

        {/* Per-question confidence */}
        {selected !== null && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-text-muted">Confidence:</span>
            {([1, 2, 3] as ConfidenceLevel[]).map((level) => (
              <button
                key={level}
                onClick={() => handleSetConfidence(level)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                  confidence[currentIdx] === level
                    ? level === 1 ? 'bg-red-100 text-red-700 border border-red-300'
                      : level === 2 ? 'bg-amber-100 text-amber-700 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                    : 'bg-surface-tertiary text-text-muted hover:bg-surface-secondary'
                }`}
              >
                {CONFIDENCE_LABELS[level]}
              </button>
            ))}
          </div>
        )}

        {/* Navigation */}
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={handlePrev}
            disabled={currentIdx === 0}
            className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-tertiary disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>

          <div className="flex items-center gap-2">
            {flagged.size > 0 && (
              <span className="text-[10px] text-amber-500 flex items-center gap-0.5">
                <Flag className="h-3 w-3" /> {flagged.size}
              </span>
            )}
          </div>

          {selected !== null && (
            <button
              onClick={handleNext}
              className="flex items-center gap-1 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 transition-colors"
            >
              {currentIdx < questions.length - 1 ? (
                <>Next <ChevronRight className="h-4 w-4" /></>
              ) : (
                <>Finish <BarChart3 className="h-4 w-4" /></>
              )}
            </button>
          )}
        </div>
      </Card>
    </div>
  )
}