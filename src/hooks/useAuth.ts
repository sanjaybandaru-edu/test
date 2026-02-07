import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'
import api from '@/config/api'

export function useBootstrapAuth() {
  const { token, setUser, logout } = useAuthStore()

  useEffect(() => {
    if (!token) return

    api
      .get('/api/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => logout())
  }, [token, setUser, logout])
}