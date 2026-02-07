import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { EmptyState } from '@/components/common/EmptyState'
import { StickyNote, Trash2, Pencil, Save, X } from 'lucide-react'

interface NoteItem {
  id: string
  losPageId: string
  content: string
  createdAt: string
  updatedAt: string
  losPage: { losTitle: string; moduleId: string }
}

export default function NotesPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes'],
    queryFn: async () => {
      const { data } = await api.get<{ notes: NoteItem[] }>('/api/annotations/notes')
      return data.notes
    },
  })

  const deleteNote = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/annotations/notes/${id}`)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notes'] })
    },
  })

  const updateNote = useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      await api.patch(`/api/annotations/notes/${id}`, { content })
    },
    onSuccess: () => {
      setEditingId(null)
      void queryClient.invalidateQueries({ queryKey: ['notes'] })
    },
  })

  function startEdit(note: NoteItem) {
    setEditingId(note.id)
    setEditContent(note.content)
  }

  if (isLoading) return <LoadingSpinner className="mt-20" text="Loading notes..." />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Notes</h1>
        <p className="text-sm text-text-secondary">{notes.length} notes</p>
      </div>

      {notes.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="h-12 w-12" />}
          title="No notes yet"
          description="Add notes while studying LOS pages to collect them here."
        />
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <Card key={note.id}>
              <div className="mb-2 flex items-center justify-between">
                <Link
                  to={`/learn/${note.losPageId}`}
                  className="text-sm font-medium text-primary-600 hover:underline"
                >
                  {note.losPage.losTitle}
                </Link>
                <div className="flex items-center gap-1">
                  {editingId === note.id ? (
                    <>
                      <button
                        onClick={() => updateNote.mutate({ id: note.id, content: editContent })}
                        className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                      >
                        <Save className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="rounded p-1 text-text-muted hover:bg-surface-tertiary"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => startEdit(note)}
                        className="rounded p-1 text-text-muted hover:text-primary-600"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteNote.mutate(note.id)}
                        className="rounded p-1 text-text-muted hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editingId === note.id ? (
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  rows={4}
                  className="w-full rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary-500"
                />
              ) : (
                <p className="whitespace-pre-wrap text-sm text-text-secondary">{note.content}</p>
              )}

              <p className="mt-2 text-xs text-text-muted">
                {new Date(note.updatedAt).toLocaleDateString()}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}