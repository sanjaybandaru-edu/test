import { useState, useRef, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/config/api'
import { Card } from '@/components/common/Card'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { MessageSquare, Send, Plus, Loader2 } from 'lucide-react'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

interface ChatSession {
  id: string
  title: string
  updatedAt: string
  _count: { messages: number }
}

export default function AssistantPage() {
  const queryClient = useQueryClient()
  const [activeSession, setActiveSession] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Load sessions
  const { data: sessions = [] } = useQuery({
    queryKey: ['chat-sessions'],
    queryFn: async () => {
      const { data } = await api.get<{ sessions: ChatSession[] }>('/api/chat/sessions')
      return data.sessions
    },
  })

  // Load messages for active session
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['chat-messages', activeSession],
    queryFn: async () => {
      const { data } = await api.get<{ messages: ChatMessage[] }>(
        `/api/chat/sessions/${activeSession}/messages`,
      )
      return data.messages
    },
    enabled: !!activeSession,
  })

  // Create session
  const createSession = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/api/chat/sessions', { title: 'New Chat' })
      return data.session as ChatSession
    },
    onSuccess: (session) => {
      setActiveSession(session.id)
      void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] })
    },
  })

  // Send message
  const sendMessage = useMutation({
    mutationFn: async ({ sessionId, content }: { sessionId: string; content: string }) => {
      const { data } = await api.post(`/api/chat/sessions/${sessionId}/messages`, { content })
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat-messages', activeSession] })
      void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] })
    },
  })

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend() {
    const text = input.trim()
    if (!text || sendMessage.isPending) return

    let sessionId = activeSession
    if (!sessionId) {
      const session = await createSession.mutateAsync()
      sessionId = session.id
    }

    setInput('')
    sendMessage.mutate({ sessionId, content: text })
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex h-[calc(100vh-64px)] gap-4">
      {/* Sidebar - session list */}
      <div className="hidden w-64 flex-shrink-0 flex-col gap-2 md:flex">
        <button
          onClick={() => createSession.mutate()}
          disabled={createSession.isPending}
          className="flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>

        <div className="flex-1 space-y-1 overflow-y-auto">
          {sessions.map((session) => (
            <button
              key={session.id}
              onClick={() => setActiveSession(session.id)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                activeSession === session.id
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-text-secondary hover:bg-surface-tertiary'
              }`}
            >
              <p className="truncate">{session.title}</p>
              <p className="text-xs text-text-muted">{session._count.messages} messages</p>
            </button>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex flex-1 flex-col">
        {!activeSession ? (
          <div className="flex flex-1 flex-col items-center justify-center text-text-muted">
            <MessageSquare className="mb-3 h-12 w-12" />
            <p className="text-lg font-medium">CFA Study Assistant</p>
            <p className="mb-4 text-sm">Ask any CFA Level I question or start a new chat.</p>
            <button
              onClick={() => createSession.mutate()}
              className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              Start New Chat
            </button>
          </div>
        ) : (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {messagesLoading ? (
                <LoadingSpinner text="Loading messages..." />
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-text-muted">
                  <p className="text-sm">Send a message to start the conversation.</p>
                </div>
              ) : (
                <div className="mx-auto max-w-2xl space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <Card
                        className={`max-w-[80%] ${
                          msg.role === 'user'
                            ? 'bg-primary-600 text-white'
                            : ''
                        }`}
                      >
                        <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      </Card>
                    </div>
                  ))}
                  {sendMessage.isPending && (
                    <div className="flex justify-start">
                      <Card>
                        <div className="flex items-center gap-2 text-sm text-text-muted">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Thinking...
                        </div>
                      </Card>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input */}
            <div className="border-t border-border bg-surface px-4 py-3">
              <div className="mx-auto flex max-w-2xl gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask a CFA question..."
                  rows={1}
                  className="flex-1 resize-none rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || sendMessage.isPending}
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}