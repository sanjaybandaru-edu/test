import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import api from '@/config/api'
import { AppLayout } from '@/components/layout/AppLayout'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'

// Pages
import LoginPage from '@/pages/LoginPage'
import RegisterPage from '@/pages/RegisterPage'
import DashboardPage from '@/pages/DashboardPage'
import KanbanPage from '@/pages/KanbanPage'
import SubjectsPage from '@/pages/SubjectsPage'
import ModulePage from '@/pages/ModulePage'
import LosLearningPage from '@/pages/LosLearningPage'
import QuizPage from '@/pages/QuizPage'
import AnalyticsPage from '@/pages/AnalyticsPage'
import BookmarksPage from '@/pages/BookmarksPage'
import NotesPage from '@/pages/NotesPage'
import AssistantPage from '@/pages/AssistantPage'
import SettingsPage from '@/pages/SettingsPage'
import StudyPlanPage from '@/pages/StudyPlanPage'
import WeaknessRadarPage from '@/pages/WeaknessRadarPage'
import MistakeJournalPage from '@/pages/MistakeJournalPage'
import GoalsPage from '@/pages/GoalsPage'
import RevisionCalendarPage from '@/pages/RevisionCalendarPage'
import SearchPage from '@/pages/SearchPage'

function App() {
  const { token, isAuthenticated, setUser, logout } = useAuthStore()

  // Bootstrap: fetch current user from token on mount
  useEffect(() => {
    if (!token) return

    api
      .get('/api/auth/me')
      .then((res) => {
        setUser(res.data.user)
      })
      .catch(() => {
        logout()
      })
  }, [token, setUser, logout])

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={isAuthenticated ? <Navigate to="/" replace /> : <RegisterPage />}
      />

      {/* Protected routes with AppLayout */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/kanban" element={<KanbanPage />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:subjectId" element={<SubjectsPage />} />
        <Route path="/module/:moduleId" element={<ModulePage />} />
        <Route path="/learn/:pageId" element={<LosLearningPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/study-plan" element={<StudyPlanPage />} />
        <Route path="/weakness" element={<WeaknessRadarPage />} />
        <Route path="/mistakes" element={<MistakeJournalPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/calendar" element={<RevisionCalendarPage />} />
        <Route path="/search" element={<SearchPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App