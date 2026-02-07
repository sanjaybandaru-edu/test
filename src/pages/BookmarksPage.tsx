import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { EmptyState } from '@/components/common/EmptyState'
import { Bookmark, Trash2, BookOpen } from 'lucide-react'

interface BookmarkItem {
  id: string
  losPageId: string
  label: string | null
  createdAt: string
  losPage: { losTitle: string; moduleId: string }
}

export default function BookmarksPage() {
  const queryClient = useQueryClient()

  const { data: bookmarks = [], isLoading } = useQuery({
    queryKey: ['bookmarks'],
    queryFn: async () => {
      const { data } = await api.get<{ bookmarks: BookmarkItem[] }>('/api/annotations/bookmarks')
      return data.bookmarks
    },
  })

  const deleteBookmark = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/annotations/bookmarks/${id}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookmarks'] })
    },
  })

  if (isLoading) return <LoadingSpinner className="mt-20" text="Loading bookmarks..." />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Bookmarks</h1>
        <p className="text-sm text-text-secondary">{bookmarks.length} bookmarked pages</p>
      </div>

      {bookmarks.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-12 w-12" />}
          title="No bookmarks yet"
          description="Bookmark LOS pages while studying to find them here."
        />
      ) : (
        <div className="space-y-2">
          {bookmarks.map((bm) => (
            <Card key={bm.id}>
              <div className="flex items-center gap-3">
                <BookOpen className="h-5 w-5 flex-shrink-0 text-primary-600" />
                <Link to={`/learn/${bm.losPageId}`} className="flex-1 hover:underline">
                  <p className="text-sm font-medium text-text-primary">{bm.losPage.losTitle}</p>
                  {bm.label && <p className="text-xs text-text-muted">{bm.label}</p>}
                </Link>
                <button
                  onClick={() => deleteBookmark.mutate(bm.id)}
                  className="rounded p-1 text-text-muted hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}