import ReactMarkdown from 'react-markdown'
import remarkMath from 'remark-math'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'
import rehypeKatex from 'rehype-katex'

interface Props {
  content: string
  className?: string
}

/**
 * Escape currency dollar signs so remark-math doesn't treat them as LaTeX.
 * Matches patterns like $50, $5M, $50.5M, $1,000, $5 million etc.
 * Leaves actual LaTeX ($x^2$, $$\sum$$) untouched.
 */
function escapeCurrencyDollars(text: string): string {
  // First protect real LaTeX block math $$...$$
  const blocks: string[] = []
  let s = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
    blocks.push(m)
    return `__BLOCK_MATH_${blocks.length - 1}__`
  })

  // Protect real LaTeX inline math $...$  (contains letters/operators like x, \frac, ^, _, etc.)
  const inlines: string[] = []
  s = s.replace(/\$([^$\n]+?)\$/g, (m, inner: string) => {
    // If inner looks like math (contains backslash, ^, _, {, }, or is short algebraic)
    if (/[\\^_{}]/.test(inner) || /^[a-zA-Z0-9\s+\-*/=<>().]+$/.test(inner.trim())) {
      // But if it starts with a digit and has currency-like suffix, it's money
      if (/^\d/.test(inner.trim()) && /[MBKmillion|billion|thousand]/i.test(inner)) {
        return m // leave as is, will be escaped below
      }
      inlines.push(m)
      return `__INLINE_MATH_${inlines.length - 1}__`
    }
    return m
  })

  // Now escape remaining $ that are followed by digits (currency patterns)
  // $50, $50M, $50.5M, $1,000, $5 million, etc.
  s = s.replace(/\$(\d)/g, '\\$$1')

  // Restore protected math
  s = s.replace(/__INLINE_MATH_(\d+)__/g, (_, i) => inlines[parseInt(i)])
  s = s.replace(/__BLOCK_MATH_(\d+)__/g, (_, i) => blocks[parseInt(i)])

  return s
}

export function RichMarkdown({ content, className = '' }: Props) {
  const processedContent = escapeCurrencyDollars(content || '')
  return (
    <div
      className={`prose prose-sm max-w-none
        text-text-secondary
        prose-headings:text-text-primary prose-headings:font-semibold
        prose-h2:text-lg prose-h2:mt-6 prose-h2:mb-3
        prose-h3:text-base prose-h3:mt-4 prose-h3:mb-2
        prose-h4:text-sm prose-h4:mt-3 prose-h4:mb-1
        prose-p:my-2 prose-p:leading-relaxed
        prose-strong:text-text-primary prose-strong:font-semibold
        prose-a:text-primary-600 prose-a:no-underline hover:prose-a:underline
        prose-ul:my-2 prose-ul:pl-5 prose-ul:list-disc
        prose-ol:my-2 prose-ol:pl-5 prose-ol:list-decimal
        prose-li:my-0.5 prose-li:leading-relaxed
        prose-code:rounded prose-code:bg-surface-tertiary prose-code:px-1.5 prose-code:py-0.5 prose-code:text-xs prose-code:font-medium prose-code:text-primary-700 prose-code:before:content-none prose-code:after:content-none
        prose-pre:bg-surface-tertiary prose-pre:text-text-primary prose-pre:rounded-lg
        prose-blockquote:border-l-primary-400 prose-blockquote:bg-primary-50/30 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
        prose-table:text-sm
        prose-th:border prose-th:border-border prose-th:bg-surface-tertiary prose-th:px-3 prose-th:py-2 prose-th:text-left prose-th:font-semibold prose-th:text-text-primary
        prose-td:border prose-td:border-border prose-td:px-3 prose-td:py-2
        prose-img:rounded-lg prose-img:shadow-md
        prose-hr:border-border
        ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]}
        rehypePlugins={[rehypeKatex]}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  )
}