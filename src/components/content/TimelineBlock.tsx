import { Card } from '@/components/common/Card'
import { Clock } from 'lucide-react'
import { RichMarkdown } from './RichMarkdown'

interface TimelineEvent {
  label: string
  title: string
  description: string
}

interface Props {
  title: string
  events: TimelineEvent[]
  description?: string
}

export function TimelineBlock({ title, events, description }: Props) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <Clock className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-text-primary">{title}</h4>
      </div>
      {description && <div className="mb-4 text-sm text-text-secondary"><RichMarkdown content={description} /></div>}
      <div className="relative ml-4 border-l-2 border-primary-200 pl-6">
        {events.map((event, idx) => (
          <div key={idx} className="relative mb-6 last:mb-0">
            {/* Dot on the timeline */}
            <div className="absolute -left-[31px] flex h-5 w-5 items-center justify-center rounded-full border-2 border-primary-400 bg-white">
              <div className="h-2 w-2 rounded-full bg-primary-500" />
            </div>
            {/* Label badge */}
            <div className="mb-1 inline-block rounded-full bg-primary-100 px-2.5 py-0.5 text-xs font-bold text-primary-700">
              {event.label}
            </div>
            <h5 className="text-sm font-semibold text-text-primary">{event.title}</h5>
            <div className="mt-0.5">
              <RichMarkdown content={event.description} className="text-xs text-text-secondary" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}