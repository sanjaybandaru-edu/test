import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/config/api'
import type { LosItem, StatsPayload, Status, ModuleSummary } from '@/types'

export function useLosItems() {
  return useQuery({
    queryKey: ['los-items'],
    queryFn: async () => {
      const { data } = await api.get<{ items: LosItem[] }>('/api/los')
      return data.items
    },
  })
}

export function useStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const { data } = await api.get<StatsPayload>('/api/stats')
      return data
    },
  })
}

export function useModules() {
  return useQuery({
    queryKey: ['modules'],
    queryFn: async () => {
      const { data } = await api.get<{ modules: ModuleSummary[] }>('/api/modules')
      return data.modules
    },
  })
}

export function useUpdateLos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      const { data } = await api.patch<{ item: LosItem }>(`/api/los/${id}`, patch)
      return data.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['los-items'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
  })
}

export function useCreateLos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data } = await api.post<{ item: LosItem }>('/api/los', body)
      return data.item
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['los-items'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
  })
}

export function useDeleteLos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/los/${id}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['los-items'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
  })
}

export function useKanbanData() {
  const { data: items = [], isLoading } = useLosItems()

  const columns: Record<Status, LosItem[]> = {
    todo: [],
    in_progress: [],
    review: [],
    mastered: [],
  }

  items.forEach((item) => {
    columns[item.status].push(item)
  })

  return { columns, items, isLoading }
}