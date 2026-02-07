import { Card } from '@/components/common/Card'
import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  headers: string[]
  rows: string[][]
}

export function ComparisonTableBlock({ title, headers, rows }: Props) {
  return (
    <Card>
      {title && <h4 className="mb-3 font-semibold text-text-primary">{title}</h4>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              {headers.map((h, i) => (
                <th key={i} className="px-3 py-2 text-left font-semibold text-text-primary">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-b border-border last:border-0">
                {row.map((cell, ci) => (
                  <td key={ci} className="px-3 py-2 text-text-secondary">
                    <RichMarkdown content={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}