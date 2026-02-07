import { useState, useEffect, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '@/config/api'
import { useStudySessionStore } from '@/stores/studySessionStore'
import { Play, Pause, Square, Timer, CheckCircle } from 'lucide-react'

export function StudyTimer() {
  const { isActive, isPaused, elapsed, startSession, pauseSession, resumeSession, tick, endSession } =
    useStudySessionStore()
  const [showSummary, setShowSummary] = useState(false)
  const [savedMinutes, setSavedMinutes] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const logStudy = useMutation({
    mutationFn: async (minutes: number) => {
      await api.post('/api/study-log', { minutes })
    },
  })

  useEffect(() => {
    if (isActive && !isPaused) {
      intervalRef.current = setInterval(() => tick(), 1000)
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isActive, isPaused, tick])

  function handleStop() {
    const minutes = Math.max(1, Math.round(elapsed / 60))
    setSavedMinutes(minutes)
    logStudy.mutate(minutes)
    endSession()
    setShowSummary(true)
    setTimeout(() => setShowSummary(false), 3000)
  }

  const hours = Math.floor(elapsed / 3600)
  const mins = Math.floor((elapsed % 3600) / 60)
  const secs = elapsed % 60

  const timeStr = hours > 0
    ? `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`

  if (showSummary) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle className="h-3.5 w-3.5" />
        {savedMinutes} min logged
      </div>
    )
  }

  if (!isActive) {
    return (
      <button
        onClick={() => startSession()}
        className="flex items-center gap-1.5 rounded-xl bg-surface-tertiary/70 px-3 py-1.5 text-xs font-medium text-text-secondary transition-all hover:bg-primary-50 hover:text-primary-600"
      >
        <Timer className="h-3.5 w-3.5" />
        Study Timer
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary-50 to-purple-50 px-3 py-1.5 ring-1 ring-primary-200">
      <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary-500" />
      <span className="font-mono text-sm font-bold tabular-nums text-primary-700">{timeStr}</span>
      <div className="flex gap-0.5">
        {isPaused ? (
          <button onClick={resumeSession} className="flex h-6 w-6 items-center justify-center rounded-lg text-primary-600 transition-colors hover:bg-primary-100">
            <Play className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button onClick={pauseSession} className="flex h-6 w-6 items-center justify-center rounded-lg text-primary-600 transition-colors hover:bg-primary-100">
            <Pause className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={handleStop} className="flex h-6 w-6 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50">
          <Square className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}