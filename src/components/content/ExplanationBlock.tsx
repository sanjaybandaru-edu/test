import { RichMarkdown } from './RichMarkdown'

interface Props {
  title: string
  content: string
}

export function ExplanationBlock({ title, content }: Props) {
  return (
    <section className="space-y-2">
      {title && <h3 className="text-lg font-semibold text-text-primary">{title}</h3>}
      <RichMarkdown content={content} />
    </section>
  )
}