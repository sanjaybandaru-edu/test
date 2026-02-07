import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
  hover?: boolean
  gradient?: boolean
}

export function Card({ children, className = '', hover = false, gradient = false }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-border/50 bg-surface p-5 shadow-sm transition-all duration-200 ${
        hover ? 'hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md hover:shadow-primary-500/5' : ''
      } ${gradient ? 'bg-gradient-to-br from-surface to-surface-tertiary' : ''} ${className}`}
    >
      {children}
    </div>
  )
}