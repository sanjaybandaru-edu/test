import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/config/api'

interface ModuleGenerationStatus {
  id: string
  status: 'not_generated' | 'generating' | 'generated' | 'partial' | 'error'
  pageCount: number
  errorMessage: string | null
  generatedAt: string | null
}

interface LosPageSummary {
  id: string
  moduleId: string
  losIndex: number
  losTitle: string
  estimatedTime: number
  difficulty: string
  createdAt: string
}

interface LosPageFull extends LosPageSummary {
  content: {
    losTitle: string
    estimatedTime: number
    difficulty: string
    sections: unknown[]
  }
}

export function useModuleGenerationStatus(moduleId: string | undefined) {
  return useQuery({
    queryKey: ['module-status', moduleId],
    queryFn: async () => {
      const { data } = await api.get<{ status: ModuleGenerationStatus }>(
        `/api/content/module/${moduleId}/status`,
      )
      return data.status
    },
    enabled: !!moduleId,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'generating' ? 3000 : false
    },
  })
}

export function useModulePages(moduleId: string | undefined) {
  return useQuery({
    queryKey: ['module-pages', moduleId],
    queryFn: async () => {
      const { data } = await api.get<{ pages: LosPageSummary[] }>(
        `/api/content/module/${moduleId}/pages`,
      )
      return data.pages
    },
    enabled: !!moduleId,
  })
}

export function useLosPage(pageId: string | undefined) {
  return useQuery({
    queryKey: ['los-page', pageId],
    queryFn: async () => {
      const { data } = await api.get<{ page: LosPageFull }>(
        `/api/content/page/${pageId}`,
      )
      return data.page
    },
    enabled: !!pageId,
  })
}

export function useTriggerGeneration() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (moduleId: string) => {
      const { data } = await api.post(`/api/content/module/${moduleId}/generate`)
      return data
    },
    onSuccess: (_data, moduleId) => {
      void queryClient.invalidateQueries({ queryKey: ['module-status', moduleId] })
      void queryClient.invalidateQueries({ queryKey: ['module-pages', moduleId] })
    },
  })
}

export function useUpdateReadingProgress() {
  return useMutation({
    mutationFn: async ({
      pageId,
      ...body
    }: {
      pageId: string
      scrollPercent?: number
      confidence?: number
      timeSpent?: number
    }) => {
      const { data } = await api.post(`/api/content/page/${pageId}/progress`, body)
      return data.progress
    },
  })
}