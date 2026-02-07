import { Loader2 } from 'lucide-react'

interface LoadingSpinnerProps {
  text?: string
  className?: string
}

export function LoadingSpinner({ text = 'Loading...', className = '' }: LoadingSpinnerProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 ${className}`}>
      <div className="relative">
        <div className="h-10 w-10 rounded-full border-2 border-primary-100" />
        <Loader2 className="absolute inset-0 h-10 w-10 animate-spin text-primary-500" />
      </div>
      {text && <p className="text-sm font-medium text-text-muted">{text}</p>}
    </div>
  )
}