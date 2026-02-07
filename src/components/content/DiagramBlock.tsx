import { Card } from '@/components/common/Card'
import { GitBranch } from 'lucide-react'

interface DiagramNode {
  id: string
  label: string
  description?: string
}

interface DiagramEdge {
  from: string
  to: string
  label?: string
}

interface Props {
  title: string
  diagramType: 'flow' | 'cycle' | 'hierarchy'
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  description?: string
}

export function DiagramBlock({ title, diagramType, nodes, edges, description }: Props) {
  if (diagramType === 'cycle') {
    return <CycleDiagram title={title} nodes={nodes} description={description} />
  }

  if (diagramType === 'hierarchy') {
    return <HierarchyDiagram title={title} nodes={nodes} edges={edges} description={description} />
  }

  // Default: flow diagram
  return <FlowDiagram title={title} nodes={nodes} edges={edges} description={description} />
}

function FlowDiagram({
  title,
  nodes,
  edges,
  description,
}: {
  title: string
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  description?: string
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <GitBranch className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-text-primary">{title}</h4>
      </div>
      {description && <p className="mb-4 text-sm text-text-secondary">{description}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2 py-4">
        {nodes.map((node, idx) => {
          const edge = edges.find((e) => e.from === node.id)
          return (
            <div key={node.id} className="flex items-center gap-2">
              <div className="rounded-lg border-2 border-primary-300 bg-primary-50 px-4 py-3 text-center shadow-sm">
                <p className="text-sm font-semibold text-primary-800">{node.label}</p>
                {node.description && (
                  <p className="mt-1 text-xs text-primary-600">{node.description}</p>
                )}
              </div>
              {idx < nodes.length - 1 && (
                <div className="flex items-center gap-1">
                  <div className="h-0.5 w-6 bg-primary-300" />
                  <svg className="h-3 w-3 text-primary-400" fill="currentColor" viewBox="0 0 12 12">
                    <path d="M4 1l6 5-6 5V1z" />
                  </svg>
                  {edge?.label && (
                    <span className="absolute mt-6 text-xs text-text-muted">{edge.label}</span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function CycleDiagram({
  title,
  nodes,
  description,
}: {
  title: string
  nodes: DiagramNode[]
  description?: string
}) {
  const count = nodes.length
  const radius = 120
  const centerX = 160
  const centerY = 140

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <GitBranch className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-text-primary">{title}</h4>
      </div>
      {description && <p className="mb-4 text-sm text-text-secondary">{description}</p>}
      <div className="flex justify-center py-4">
        <svg width="320" height="280" viewBox="0 0 320 280">
          {/* Arrows between nodes */}
          {nodes.map((_, idx) => {
            const angle1 = (2 * Math.PI * idx) / count - Math.PI / 2
            const angle2 = (2 * Math.PI * ((idx + 1) % count)) / count - Math.PI / 2
            const x1 = centerX + radius * Math.cos(angle1)
            const y1 = centerY + radius * Math.sin(angle1)
            const x2 = centerX + radius * Math.cos(angle2)
            const y2 = centerY + radius * Math.sin(angle2)
            const midX = (x1 + x2) / 2
            const midY = (y1 + y2) / 2
            // Curve outward
            const cx = midX + (midX - centerX) * 0.3
            const cy = midY + (midY - centerY) * 0.3
            return (
              <path
                key={idx}
                d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                fill="none"
                stroke="#a5b4fc"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
              />
            )
          })}
          <defs>
            <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
              <path d="M0,0 L8,3 L0,6Z" fill="#a5b4fc" />
            </marker>
          </defs>
          {/* Nodes */}
          {nodes.map((node, idx) => {
            const angle = (2 * Math.PI * idx) / count - Math.PI / 2
            const x = centerX + radius * Math.cos(angle)
            const y = centerY + radius * Math.sin(angle)
            return (
              <g key={node.id}>
                <rect
                  x={x - 45}
                  y={y - 18}
                  width="90"
                  height="36"
                  rx="8"
                  fill="#eef2ff"
                  stroke="#818cf8"
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={y + 1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-primary-800 text-xs font-semibold"
                >
                  {node.label.length > 14 ? node.label.substring(0, 12) + '…' : node.label}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </Card>
  )
}

function HierarchyDiagram({
  title,
  nodes,
  edges,
  description,
}: {
  title: string
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  description?: string
}) {
  // Build tree levels from edges
  const childMap = new Map<string, string[]>()
  const childSet = new Set<string>()
  edges.forEach((e) => {
    const children = childMap.get(e.from) ?? []
    children.push(e.to)
    childMap.set(e.from, children)
    childSet.add(e.to)
  })
  const roots = nodes.filter((n) => !childSet.has(n.id))
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  function renderLevel(nodeIds: string[], depth: number): React.ReactNode {
    if (nodeIds.length === 0) return null
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-3">
          {nodeIds.map((id) => {
            const node = nodeMap.get(id)
            if (!node) return null
            const children = childMap.get(id) ?? []
            const bgColors = ['bg-primary-100', 'bg-accent-100', 'bg-amber-100', 'bg-purple-100']
            const borderColors = [
              'border-primary-400',
              'border-accent-400',
              'border-amber-400',
              'border-purple-400',
            ]
            const bg = bgColors[depth % bgColors.length]
            const border = borderColors[depth % borderColors.length]
            return (
              <div key={id} className="flex flex-col items-center">
                <div
                  className={`rounded-lg border-2 ${border} ${bg} px-4 py-2 text-center shadow-sm`}
                >
                  <p className="text-sm font-semibold text-text-primary">{node.label}</p>
                  {node.description && (
                    <p className="mt-0.5 text-xs text-text-secondary">{node.description}</p>
                  )}
                </div>
                {children.length > 0 && (
                  <>
                    <div className="h-4 w-0.5 bg-border" />
                    {renderLevel(children, depth + 1)}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <GitBranch className="h-5 w-5 text-primary-600" />
        <h4 className="font-semibold text-text-primary">{title}</h4>
      </div>
      {description && <p className="mb-4 text-sm text-text-secondary">{description}</p>}
      <div className="overflow-x-auto py-4">
        {renderLevel(
          roots.map((r) => r.id),
          0,
        )}
      </div>
    </Card>
  )
}