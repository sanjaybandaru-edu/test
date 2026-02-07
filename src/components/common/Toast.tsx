import { useState, useEffect, useCallback, createContext, useContext, type ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, Info, X, Undo2 } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info' | 'warning'

interface Toast {
  id: string
  type: ToastType
  message: string
  undoAction?: () => void
  duration?: number
}

interface ToastContextValue {
  toast: (type: ToastType, message: string, opts?: { undoAction?: () => void; duration?: number }) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
  warning: (message: string) => void
  undoable: (message: string, undoAction: () => void) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}

const ICONS: Record<ToastType, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
  warning: AlertTriangle,
}

const COLORS: Record<ToastType, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-blue-200 bg-blue-50 text-blue-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
}

const ICON_COLORS: Record<ToastType, string> = {
  success: 'text-emerald-500',
  error: 'text-red-500',
  info: 'text-blue-500',
  warning: 'text-amber-500',
}

let idCounter = 0

function ToastItem({ toast: t, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const Icon = ICONS[t.type]

  useEffect(() => {
    const timer = setTimeout(() => onDismiss(t.id), t.duration ?? 4000)
    return () => clearTimeout(timer)
  }, [t.id, t.duration, onDismiss])

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm animate-slide-in-right ${COLORS[t.type]}`}
      role="alert"
    >
      <Icon className={`h-4 w-4 flex-shrink-0 ${ICON_COLORS[t.type]}`} />
      <span className="text-sm font-medium flex-1">{t.message}</span>
      {t.undoAction && (
        <button
          onClick={() => { t.undoAction?.(); onDismiss(t.id) }}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold hover:bg-black/5 transition-colors"
        >
          <Undo2 className="h-3 w-3" /> Undo
        </button>
      )}
      <button
        onClick={() => onDismiss(t.id)}
        className="rounded-md p-0.5 hover:bg-black/5 transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addToast = useCallback(
    (type: ToastType, message: string, opts?: { undoAction?: () => void; duration?: number }) => {
      const id = `toast-${++idCounter}`
      setToasts((prev) => [...prev.slice(-4), { id, type, message, ...opts }])
    },
    [],
  )

  const value: ToastContextValue = {
    toast: addToast,
    success: useCallback((m: string) => addToast('success', m), [addToast]),
    error: useCallback((m: string) => addToast('error', m), [addToast]),
    info: useCallback((m: string) => addToast('info', m), [addToast]),
    warning: useCallback((m: string) => addToast('warning', m), [addToast]),
    undoable: useCallback((m: string, fn: () => void) => addToast('info', m, { undoAction: fn, duration: 6000 }), [addToast]),
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast container — fixed bottom-right */}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}