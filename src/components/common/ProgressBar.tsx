interface ProgressBarProps {
  value: number
  max?: number
  size?: 'sm' | 'md' | 'lg'
  color?: 'primary' | 'accent' | 'warm' | 'success'
  showLabel?: boolean
  className?: string
}

const SIZE_CLASSES = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-4',
}

const COLOR_CLASSES = {
  primary: 'from-primary-500 to-purple-500',
  accent: 'from-accent-400 to-accent-600',
  warm: 'from-amber-400 to-orange-500',
  success: 'from-emerald-400 to-emerald-600',
}

export function ProgressBar({
  value,
  max = 100,
  size = 'md',
  color = 'primary',
  showLabel = false,
  className = '',
}: ProgressBarProps) {
  const percent = Math.min(100, Math.max(0, (value / max) * 100))

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className={`flex-1 overflow-hidden rounded-full bg-surface-tertiary ${SIZE_CLASSES[size]}`}>
        <div
          className={`${SIZE_CLASSES[size]} rounded-full bg-gradient-to-r ${COLOR_CLASSES[color]} transition-all duration-500 ease-out`}
          style={{ width: `${percent}%` }}
        />
      </div>
      {showLabel && (
        <span className="shrink-0 text-xs font-semibold tabular-nums text-text-secondary">
          {Math.round(percent)}%
        </span>
      )}
    </div>
  )
}