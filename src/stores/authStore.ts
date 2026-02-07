import { create } from 'zustand'
import type { UserSession } from '@/types'
import { TOKEN_KEY } from '@/config/api'

interface AuthState {
  token: string
  user: UserSession | null
  isAuthenticated: boolean
  setAuth: (token: string, user: UserSession) => void
  setUser: (user: UserSession) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem(TOKEN_KEY) ?? '',
  user: null,
  isAuthenticated: !!localStorage.getItem(TOKEN_KEY),

  setAuth: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token)
    set({ token, user, isAuthenticated: true })
  },

  setUser: (user) => {
    set({ user })
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ token: '', user: null, isAuthenticated: false })
  },
}))