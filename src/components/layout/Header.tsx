import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Sun, Moon, LogOut, User, Search, Bell, X, AlertTriangle, TrendingDown, Flame, Target, Clock, Menu } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { StudyTimer } from '@/components/common/StudyTimer'
import api from '@/config/api'

interface CoachAlert {
  id: string; type: string; message: string; read: boolean; createdAt: string
}

const ALERT_ICONS: Record<string, typeof AlertTriangle> = {
  no_review: Clock, accuracy_drop: TrendingDown, streak_risk: Flame,
  goal_behind: Target, overdue_reviews: AlertTriangle,
}

interface HeaderProps {
  onMenuToggle?: () => void
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { user, logout } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [alertsOpen, setAlertsOpen] = useState(false)
  const alertRef = useRef<HTMLDivElement>(null)

  // Generate + fetch alerts
  const { data: alertsData } = useQuery({
    queryKey: ['coach-alerts'],
    queryFn: async () => {
      await api.post('/api/alerts/generate')
      const { data } = await api.get<{ alerts: CoachAlert[] }>('/api/alerts')
      return data.alerts
    },
    refetchInterval: 5 * 60 * 1000, // every 5 min
  })

  const alerts = alertsData ?? []
  const unreadCount = alerts.filter(a => !a.read).length

  const markReadMut = useMutation({
    mutationFn: (id: string) => api.patch(`/api/alerts/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['coach-alerts'] }),
  })

  const markAllReadMut = useMutation({
    mutationFn: () => api.post('/api/alerts/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['coach-alerts'] }),
  })

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (alertRef.current && !alertRef.current.contains(e.target as Node)) setAlertsOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <header className="sticky top-0 z-20 flex h-14 sm:h-16 items-center justify-between border-b border-border/50 bg-surface/70 px-3 sm:px-6 backdrop-blur-xl">
      {/* Left — Menu + Search */}
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            onClick={onMenuToggle}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-tertiary md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <div className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search topics, modules..."
            className="w-72 rounded-xl border border-border bg-surface-tertiary/50 py-2 pl-9 pr-4 text-sm text-text-primary outline-none transition-all placeholder:text-text-muted focus:border-primary-400 focus:bg-surface focus:ring-2 focus:ring-primary-500/20"
            onFocus={() => navigate('/search')}
            readOnly
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Study Timer — hidden on very small screens */}
        <div className="hidden sm:block">
          <StudyTimer />
        </div>

        {/* Divider */}
        <div className="mx-1 h-8 w-px bg-border/50 hidden sm:block" />

        {/* Coach Alerts Bell */}
        <div className="relative" ref={alertRef}>
          <button
            onClick={() => setAlertsOpen(p => !p)}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-amber-50 hover:text-amber-600"
            title="Coach Alerts"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h3 className="text-sm font-semibold text-text-primary">Coach Alerts</h3>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button onClick={() => markAllReadMut.mutate()} className="text-[10px] text-primary-600 hover:underline">
                      Mark all read
                    </button>
                  )}
                  <button onClick={() => setAlertsOpen(false)}><X className="h-4 w-4 text-text-muted" /></button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {alerts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-text-muted">No alerts</div>
                ) : (
                  alerts.slice(0, 10).map(a => {
                    const Icon = ALERT_ICONS[a.type] ?? AlertTriangle
                    return (
                      <div
                        key={a.id}
                        className={`flex items-start gap-3 border-b border-border/50 px-4 py-3 transition-colors hover:bg-surface-tertiary ${!a.read ? 'bg-primary-50/30' : ''}`}
                        onClick={() => { if (!a.read) markReadMut.mutate(a.id) }}
                      >
                        <Icon className="h-4 w-4 mt-0.5 flex-shrink-0 text-amber-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-text-primary">{a.message}</p>
                          <p className="text-[10px] text-text-muted mt-0.5">
                            {new Date(a.createdAt).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        {!a.read && <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-primary-500" />}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-primary-50 hover:text-primary-600"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
        </button>

        {/* User info — compact on mobile */}
        {user && (
          <div className="hidden sm:flex items-center gap-2.5 rounded-xl bg-surface-tertiary/50 px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500 to-purple-600 text-white shadow-sm">
              <User className="h-3.5 w-3.5" />
            </div>
            <span className="hidden text-sm font-medium text-text-primary lg:inline">
              {user.name}
            </span>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={logout}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-all hover:bg-red-50 hover:text-red-500"
          title="Logout"
        >
          <LogOut className="h-[18px] w-[18px]" />
        </button>
      </div>
    </header>
  )
}