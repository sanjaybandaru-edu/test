import { useState, useCallback } from 'react'
import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  type DragOverEvent,
  DragOverlay,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  TouchSensor,
  useSensor,
  useSensors,
  MeasuringStrategy,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import type { LosItem, Status } from '@/types'
import { KANBAN_COLUMNS } from '@/config/constants'
import { KanbanColumn } from './KanbanColumn'
import { KanbanCardOverlay } from './KanbanCard'

const STATUS_ORDER: Status[] = KANBAN_COLUMNS.map((c) => c.id)

const measuring = {
  droppable: {
    strategy: MeasuringStrategy.Always,
  },
}

interface KanbanBoardProps {
  columns: Record<Status, LosItem[]>
  unfilteredCounts: Record<Status, number>
  onMove: (itemId: string, newStatus: Status) => void
  onAdvance: (item: LosItem) => void
  onCardClick: (item: LosItem) => void
  allItems: LosItem[]
}

export function KanbanBoard({
  columns,
  unfilteredCounts,
  onMove,
  onAdvance,
  onCardClick,
  allItems,
}: KanbanBoardProps) {
  const [activeItem, setActiveItem] = useState<LosItem | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const id = String(event.active.id)
      const found = allItems.find((i) => i.id === id)
      if (found) setActiveItem(found)
    },
    [allItems],
  )

  // Move card between columns in real time during drag
  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event
      if (!over) return

      const activeId = String(active.id)
      const overId = String(over.id)

      // Find source status
      let sourceStatus: Status | null = null
      for (const status of STATUS_ORDER) {
        if (columns[status].some((item) => item.id === activeId)) {
          sourceStatus = status
          break
        }
      }

      // Find target status
      let targetStatus: Status | null = null
      if (STATUS_ORDER.includes(overId as Status)) {
        targetStatus = overId as Status
      } else {
        for (const status of STATUS_ORDER) {
          if (columns[status].some((item) => item.id === overId)) {
            targetStatus = status
            break
          }
        }
      }

      // If dragging to a different column, move immediately for visual feedback
      if (sourceStatus && targetStatus && sourceStatus !== targetStatus) {
        onMove(activeId, targetStatus)
      }
    },
    [columns, onMove],
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveItem(null)

      if (!over) return

      const activeId = String(active.id)
      const overId = String(over.id)
      if (activeId === overId) return

      // Final placement
      let targetStatus: Status | null = null
      if (STATUS_ORDER.includes(overId as Status)) {
        targetStatus = overId as Status
      } else {
        for (const status of STATUS_ORDER) {
          if (columns[status].some((item) => item.id === overId)) {
            targetStatus = status
            break
          }
        }
      }

      if (targetStatus) {
        onMove(activeId, targetStatus)
      }
    },
    [columns, onMove],
  )

  const handleDragCancel = useCallback(() => {
    setActiveItem(null)
  }, [])

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      measuring={measuring}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KANBAN_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            title={col.label}
            hint={col.hint}
            items={columns[col.id]}
            totalForStatus={unfilteredCounts[col.id]}
            onAdvance={onAdvance}
            onCardClick={onCardClick}
          />
        ))}
      </div>

      <DragOverlay
        dropAnimation={{
          duration: 250,
          easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
        }}
      >
        {activeItem ? <KanbanCardOverlay item={activeItem} /> : null}
      </DragOverlay>
    </DndContext>
  )
}