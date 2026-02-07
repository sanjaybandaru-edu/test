import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '@/config/api'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { Card } from '@/components/common/Card'
import { Sun, Moon, User, Calendar, Save, LogOut } from 'lucide-react'

export default function SettingsPage() {
  const { user, logout } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()
  const [name, setName] = useState(user?.name ?? '')
  const [examDate, setExamDate] = useState(user?.examDate ?? '')

  const updateProfile = useMutation({
    mutationFn: async (data: { name?: string; examDate?: string }) => {
      const { data: res } = await api.patch('/api/profile', data)
      return res
    },
    onSuccess: () => {
      useAuthStore.getState().setUser({
        ...user!,
        name,
        examDate,
      })
    },
  })

  function handleSave() {
    updateProfile.mutate({ name, examDate: examDate || undefined })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">Settings</h1>

      {/* Profile */}
      <Card>
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary">
          <User className="h-4 w-4" />
          Profile
        </h2>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-text-secondary">Email</label>
            <input
              value={user?.email ?? ''}
              disabled
              className="w-full rounded-lg border border-border bg-surface-tertiary px-3 py-2 text-sm text-text-muted"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-sm font-medium text-text-secondary">
              <Calendar className="h-3.5 w-3.5" />
              Exam Date
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary-500"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={updateProfile.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {updateProfile.isPending ? 'Saving...' : 'Save Changes'}
          </button>
          {updateProfile.isSuccess && (
            <p className="text-sm text-emerald-600">Profile updated successfully.</p>
          )}
        </div>
      </Card>

      {/* Theme */}
      <Card>
        <h2 className="mb-4 text-sm font-semibold text-text-primary">Appearance</h2>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? (
              <Moon className="h-5 w-5 text-primary-600" />
            ) : (
              <Sun className="h-5 w-5 text-amber-500" />
            )}
            <div>
              <p className="text-sm font-medium text-text-primary">
                {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </p>
              <p className="text-xs text-text-muted">Switch between light and dark themes</p>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className={`relative h-7 w-12 rounded-full transition-colors ${
              theme === 'dark' ? 'bg-primary-600' : 'bg-surface-tertiary'
            }`}
          >
            <div
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                theme === 'dark' ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </Card>

      {/* Logout */}
      <Card>
        <button
          onClick={logout}
          className="flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </Card>
    </div>
  )
}