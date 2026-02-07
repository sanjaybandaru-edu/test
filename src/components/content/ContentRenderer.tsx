import { ExplanationBlock } from './ExplanationBlock'
import { FormulaBlock } from './FormulaBlock'
import { KeyConceptBlock } from './KeyConceptBlock'
import { ExampleBlock } from './ExampleBlock'
import { PracticeProblemBlock } from './PracticeProblemBlock'
import { MnemonicBlock } from './MnemonicBlock'
import { ComparisonTableBlock } from './ComparisonTableBlock'
import { SummaryBlock } from './SummaryBlock'
import { ChartBlock } from './ChartBlock'
import { DiagramBlock } from './DiagramBlock'
import { TimelineBlock } from './TimelineBlock'
import { DefinitionBlock } from './DefinitionBlock'
import { CalloutBlock } from './CalloutBlock'
import { ProConBlock } from './ProConBlock'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface ContentSection {
  id: string
  type: string
  [key: string]: any
}

interface Props {
  sections: ContentSection[]
}

export function ContentRenderer({ sections }: Props) {
  return (
    <div className="space-y-6">
      {sections.map((section) => {
        switch (section.type) {
          case 'explanation':
            return (
              <ExplanationBlock
                key={section.id}
                title={section.title ?? ''}
                content={section.content ?? ''}
              />
            )
          case 'formula':
            return (
              <FormulaBlock
                key={section.id}
                title={section.title ?? ''}
                latex={section.latex ?? ''}
                explanation={section.explanation ?? ''}
              />
            )
          case 'key_concept':
            return (
              <KeyConceptBlock
                key={section.id}
                title={section.title ?? ''}
                content={section.content ?? ''}
                importance={section.importance ?? 'medium'}
              />
            )
          case 'example':
            return (
              <ExampleBlock
                key={section.id}
                title={section.title ?? ''}
                problem={section.problem ?? ''}
                steps={section.steps ?? []}
                solution={section.solution ?? ''}
              />
            )
          case 'practice_problem':
            return (
              <PracticeProblemBlock
                key={section.id}
                question={section.question ?? ''}
                options={section.options ?? []}
                correctIndex={section.correctIndex ?? 0}
                explanation={section.explanation ?? ''}
              />
            )
          case 'mnemonic':
            return (
              <MnemonicBlock
                key={section.id}
                title={section.title ?? ''}
                content={section.content ?? ''}
                explanation={section.explanation ?? ''}
              />
            )
          case 'comparison_table':
            return (
              <ComparisonTableBlock
                key={section.id}
                title={section.title ?? ''}
                headers={section.headers ?? []}
                rows={section.rows ?? []}
              />
            )
          case 'summary':
            return (
              <SummaryBlock
                key={section.id}
                title={section.title ?? 'Key Takeaways'}
                bullets={section.bullets ?? []}
              />
            )
          case 'chart':
            return (
              <ChartBlock
                key={section.id}
                title={section.title ?? ''}
                chartType={section.chartType ?? 'line'}
                data={section.data ?? []}
                xKey={section.xKey ?? 'label'}
                series={section.series ?? []}
                description={section.description}
              />
            )
          case 'diagram':
            return (
              <DiagramBlock
                key={section.id}
                title={section.title ?? ''}
                diagramType={section.diagramType ?? 'flow'}
                nodes={section.nodes ?? []}
                edges={section.edges ?? []}
                description={section.description}
              />
            )
          case 'timeline':
            return (
              <TimelineBlock
                key={section.id}
                title={section.title ?? ''}
                events={section.events ?? []}
                description={section.description}
              />
            )
          case 'definition':
            return (
              <DefinitionBlock
                key={section.id}
                title={section.title ?? 'Key Terms'}
                terms={section.terms ?? []}
              />
            )
          case 'callout':
            return (
              <CalloutBlock
                key={section.id}
                title={section.title ?? ''}
                content={section.content ?? ''}
                calloutType={section.calloutType ?? 'note'}
              />
            )
          case 'pros_cons':
            return (
              <ProConBlock
                key={section.id}
                title={section.title ?? ''}
                pros={section.pros ?? []}
                cons={section.cons ?? []}
              />
            )
          default:
            return (
              <div key={section.id} className="rounded-lg border border-border bg-surface-tertiary p-4 text-sm text-text-muted">
                Unknown block type: {section.type}
              </div>
            )
        }
      })}
    </div>
  )
}