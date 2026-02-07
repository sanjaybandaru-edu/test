import { create } from 'zustand'

interface StudySessionState {
  isActive: boolean
  isPaused: boolean
  startTime: number | null
  pausedAt: number | null
  elapsed: number // seconds
  moduleId: string | null
  startSession: (moduleId?: string) => void
  pauseSession: () => void
  resumeSession: () => void
  endSession: () => { minutes: number; moduleId: string | null }
  tick: () => void
}

export const useStudySessionStore = create<StudySessionState>((set, get) => ({
  isActive: false,
  isPaused: false,
  startTime: null,
  pausedAt: null,
  elapsed: 0,
  moduleId: null,

  startSession: (moduleId) => {
    set({
      isActive: true,
      isPaused: false,
      startTime: Date.now(),
      pausedAt: null,
      elapsed: 0,
      moduleId: moduleId ?? null,
    })
  },

  pauseSession: () => {
    set({ isPaused: true, pausedAt: Date.now() })
  },

  resumeSession: () => {
    const state = get()
    if (state.pausedAt && state.startTime) {
      const pauseDuration = Date.now() - state.pausedAt
      set({
        isPaused: false,
        pausedAt: null,
        startTime: state.startTime + pauseDuration,
      })
    }
  },

  endSession: () => {
    const state = get()
    const minutes = Math.max(1, Math.round(state.elapsed / 60))
    const moduleId = state.moduleId
    set({
      isActive: false,
      isPaused: false,
      startTime: null,
      pausedAt: null,
      elapsed: 0,
      moduleId: null,
    })
    return { minutes, moduleId }
  },

  tick: () => {
    const state = get()
    if (state.isActive && !state.isPaused && state.startTime) {
      set({ elapsed: Math.floor((Date.now() - state.startTime) / 1000) })
    }
  },
}))