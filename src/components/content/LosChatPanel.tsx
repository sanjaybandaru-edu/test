import { useState, useRef, useEffect, useCallback } from 'react'
import {
  X, Send, Loader2, Sparkles, RotateCcw, Bot, User, Lightbulb, Calculator,
  BookOpen, HelpCircle, Zap, GripVertical, MessageSquare, Layers, Brain,
  ChevronLeft, ChevronRight, Check, RotateCw, ArrowRight, Copy, Pin,
  Bookmark,
} from 'lucide-react'
import api from '@/config/api'
import { RichMarkdown } from './RichMarkdown'
import { useToast } from '@/components/common/Toast'

interface ChatMessage { id: string; role: 'user' | 'assistant'; content: string; createdAt: string }
interface Flashcard { front: string; back: string }
interface QuizQuestion { question: string; options: string[]; correctIndex: number; explanation: string }
interface CaseStudy { vignette: string; questions: QuizQuestion[] }
type PanelTab = 'chat' | 'flashcards' | 'quiz'
type QuizMode = 'quick' | 'case_study'

interface LosChatPanelProps {
  losPageId: string; losTitle: string; moduleId: string; isOpen: boolean; onToggle: () => void
}

const MIN_W = 340, MAX_W = 700, DEF_W = 420

export function LosChatPanel({ losPageId, losTitle, isOpen, onToggle }: LosChatPanelProps) {
  const [width, setWidth] = useState(DEF_W)
  const [tab, setTab] = useState<PanelTab>('chat')
  const [sid, setSid] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [fcs, setFcs] = useState<Flashcard[]>([])
  const [fcIdx, setFcIdx] = useState(0)
  const [fcFlip, setFcFlip] = useState(false)
  const [fcLoad, setFcLoad] = useState(false)
  const [qzs, setQzs] = useState<QuizQuestion[]>([])
  const [qzIdx, setQzIdx] = useState(0)
  const [qzSel, setQzSel] = useState<number | null>(null)
  const [qzScore, setQzScore] = useState(0)
  const [qzLoad, setQzLoad] = useState(false)
  const [qzDone, setQzDone] = useState(false)
  const [qzMode, setQzMode] = useState<QuizMode | null>(null)
  const [caseStudy, setCaseStudy] = useState<CaseStudy | null>(null)

  const endRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resizing = useRef(false)

  const scrollEnd = useCallback(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [])
  useEffect(() => { scrollEnd() }, [msgs, scrollEnd])
  useEffect(() => { if (isOpen && inputRef.current && tab === 'chat') setTimeout(() => inputRef.current?.focus(), 300) }, [isOpen, tab])
  useEffect(() => { if (isOpen && !sid && !creating) mkSession() }, [isOpen]) // eslint-disable-line

  useEffect(() => {
    const c = scrollRef.current; if (!c) return
    const h = (e: WheelEvent) => {
      const { scrollTop: st, scrollHeight: sh, clientHeight: ch } = c
      if ((st === 0 && e.deltaY < 0) || (st + ch >= sh - 1 && e.deltaY > 0)) e.preventDefault()
    }
    c.addEventListener('wheel', h, { passive: false })
    return () => c.removeEventListener('wheel', h)
  }, [isOpen])

  const onResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault(); resizing.current = true
    const sx = e.clientX, sw = width
    const mm = (ev: MouseEvent) => { if (!resizing.current) return; setWidth(Math.min(MAX_W, Math.max(MIN_W, sw + sx - ev.clientX))) }
    const mu = () => { resizing.current = false; document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); document.body.style.cursor = ''; document.body.style.userSelect = '' }
    document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu)
  }, [width])

  const mkSession = async () => {
    setCreating(true)
    try { const r = await api.post('/api/chat/sessions', { losPageId, title: `Chat: ${losTitle.substring(0, 50)}...` }); setSid(r.data.session.id); setMsgs([]) }
    catch (e) { console.error(e) }
    finally { setCreating(false) }
  }

  const send = async (t?: string) => {
    const txt = t || input.trim(); if (!txt || !sid || loading) return
    if (!t) setInput(''); setLoading(true)
    const tmp: ChatMessage = { id: `t-${Date.now()}`, role: 'user', content: txt, createdAt: new Date().toISOString() }
    setMsgs(p => [...p, tmp])
    try {
      const r = await api.post(`/api/chat/sessions/${sid}/messages`, { content: txt })
      setMsgs(p => [...p.filter(m => m.id !== tmp.id), r.data.userMessage, r.data.assistantMessage])
    } catch { setMsgs(p => p.filter(m => m.id !== tmp.id)) }
    finally { setLoading(false) }
  }

  const genFc = async () => {
    if (!sid) return; setFcLoad(true); setTab('flashcards')
    try {
      const r = await api.post(`/api/chat/sessions/${sid}/messages`, { content: 'Create exactly 8 flashcards for this LOS topic. Return ONLY a JSON array. Each object: {"front":"question","back":"answer"}' })
      const m = r.data.assistantMessage.content.match(/\[[\s\S]*\]/)
      if (m) { setFcs(JSON.parse(m[0])); setFcIdx(0); setFcFlip(false) }
    } catch (e) { console.error(e) } finally { setFcLoad(false) }
  }

  const genQz = async (mode: QuizMode = 'quick') => {
    if (!sid) return; setQzLoad(true); setTab('quiz'); setQzMode(mode); setCaseStudy(null)
    try {
      if (mode === 'case_study') {
        const r = await api.post(`/api/chat/sessions/${sid}/messages`, {
          content: `Create a CFA Level I exam-style CASE STUDY (vignette) for this LOS topic. The vignette should describe a realistic professional scenario involving a fictional analyst, portfolio manager, or financial professional making decisions. Include specific data points, financial figures, and contextual details that span multiple concepts from this LOS.

Return ONLY a JSON object (no other text) with this structure:
{
  "vignette": "A detailed 150-250 word case study/vignette describing a realistic scenario with specific names, numbers, and context...",
  "questions": [
    {
      "question": "Based on the vignette, question text referencing specific details from the case...",
      "options": ["A. option", "B. option", "C. option", "D. option"],
      "correctIndex": 0,
      "explanation": "Detailed explanation referencing the vignette data and why this answer is correct..."
    }
  ]
}

Requirements:
- The vignette must feel like a real CFA exam item set with named characters, specific financial data, dates, and a professional context
- Include 4 questions that ALL reference the same vignette
- Questions should test different concepts from this LOS but all use the case data
- Each question should require analyzing the vignette information, not just recalling definitions
- Include numerical calculations where relevant
- Explanations should reference specific data from the vignette
- IMPORTANT: For currency amounts, write "USD 50 million" or "50 million" instead of using the $ symbol. Do NOT use $ for currency — use "USD" prefix or spell out the currency.`
        })
        const content = r.data.assistantMessage.content
        const jsonMatch = content.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          setCaseStudy({ vignette: parsed.vignette, questions: parsed.questions })
          setQzs(parsed.questions)
          setQzIdx(0); setQzSel(null); setQzScore(0); setQzDone(false)
        }
      } else {
        const r = await api.post(`/api/chat/sessions/${sid}/messages`, { content: 'Create exactly 5 CFA-style MCQs for this LOS. Return ONLY a JSON array. Each: {"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}' })
        const m = r.data.assistantMessage.content.match(/\[[\s\S]*\]/)
        if (m) { setQzs(JSON.parse(m[0])); setQzIdx(0); setQzSel(null); setQzScore(0); setQzDone(false) }
      }
    } catch (e) { console.error(e) } finally { setQzLoad(false) }
  }

  const resetQuizMode = () => { setQzMode(null); setQzs([]); setCaseStudy(null); setQzIdx(0); setQzSel(null); setQzScore(0); setQzDone(false) }

  const qa = [
    { icon: <Lightbulb className="h-3.5 w-3.5" />, label: 'Explain key concepts', color: 'text-amber-600 bg-amber-50 border-amber-200', prompt: `Explain the key concepts of "${losTitle.substring(0, 50)}" simply with examples.` },
    { icon: <HelpCircle className="h-3.5 w-3.5" />, label: 'Exam focus points', color: 'text-blue-600 bg-blue-50 border-blue-200', prompt: 'What are the most likely exam questions? Key testable points and traps.' },
    { icon: <Calculator className="h-3.5 w-3.5" />, label: 'Practice problem', color: 'text-green-600 bg-green-50 border-green-200', prompt: 'Create a CFA-style MCQ with 4 options and explanation.' },
    { icon: <BookOpen className="h-3.5 w-3.5" />, label: 'Quick summary', color: 'text-purple-600 bg-purple-50 border-purple-200', prompt: 'Bullet-point summary for quick revision.' },
    { icon: <Zap className="h-3.5 w-3.5" />, label: 'Mnemonic', color: 'text-red-600 bg-red-50 border-red-200', prompt: 'Create a memorable mnemonic for the key points.' },
  ]

  if (!isOpen) return null

  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: 'flashcards', label: 'Cards', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'quiz', label: 'Quiz', icon: <Brain className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="relative flex flex-shrink-0 flex-col border-l border-border bg-surface" style={{ width }}>
      <div onMouseDown={onResize} className="absolute left-0 top-0 bottom-0 z-10 w-1.5 cursor-col-resize hover:bg-violet-400/40 active:bg-violet-500/50 transition-colors group" title="Drag to resize">
        <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <GripVertical className="h-5 w-5 text-violet-400" />
        </div>
      </div>

      <div className="flex-shrink-0 border-b border-border bg-gradient-to-r from-violet-600 to-purple-600 px-3 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20"><Bot className="h-3 w-3 text-white" /></div>
            <h3 className="text-sm font-semibold text-white">Study AI</h3>
          </div>
          <div className="flex items-center gap-0.5">
            <button onClick={async () => { setSid(null); setMsgs([]); await mkSession() }} className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><RotateCcw className="h-3.5 w-3.5" /></button>
            <button onClick={onToggle} className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </div>

      <div className="flex-shrink-0 flex border-b border-border bg-surface">
        {tabs.map(t => (
          <button key={t.id} onClick={() => {
            setTab(t.id)
            if (t.id === 'flashcards' && fcs.length === 0 && !fcLoad) genFc()
            if (t.id === 'quiz' && qzs.length === 0 && !qzLoad && qzMode) genQz(qzMode)
          }} className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[12px] font-medium border-b-2 transition-all ${tab === t.id ? 'border-violet-500 text-violet-700 bg-violet-50/50' : 'border-transparent text-text-muted hover:text-text-secondary hover:bg-surface-tertiary/50'}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-none" style={{ isolation: 'isolate' }}>
        {tab === 'chat' && <ChatContent msgs={msgs} loading={loading} creating={creating} sid={sid} title={losTitle} qa={qa} send={send} endRef={endRef} />}
        {tab === 'flashcards' && <FcContent cards={fcs} idx={fcIdx} flip={fcFlip} ld={fcLoad} onFlip={() => setFcFlip(!fcFlip)} onPrev={() => { setFcIdx(Math.max(0, fcIdx - 1)); setFcFlip(false) }} onNext={() => { setFcIdx(Math.min(fcs.length - 1, fcIdx + 1)); setFcFlip(false) }} onRegen={genFc} />}
        {tab === 'quiz' && <QzContent qs={qzs} idx={qzIdx} sel={qzSel} score={qzScore} done={qzDone} ld={qzLoad}
          mode={qzMode} caseStudy={caseStudy}
          onSel={(i: number) => { if (qzSel !== null) return; setQzSel(i); if (i === qzs[qzIdx]?.correctIndex) setQzScore(s => s + 1) }}
          onNext={() => { if (qzIdx + 1 >= qzs.length) setQzDone(true); else { setQzIdx(i => i + 1); setQzSel(null) } }}
          onRestart={() => { setQzIdx(0); setQzSel(null); setQzScore(0); setQzDone(false) }}
          onRegen={genQz} onResetMode={resetQuizMode} />}
      </div>

      {tab === 'chat' && (
        <div className="flex-shrink-0 border-t border-border bg-surface px-3 py-2">
          <div className="flex items-end gap-2">
            <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Ask about formulas, concepts..."
              rows={1} className="flex-1 resize-none rounded-xl border border-border bg-surface-secondary px-3 py-2 text-[13px] text-text-primary placeholder:text-text-muted focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-400/20"
              style={{ maxHeight: '80px' }}
              onInput={e => { const t = e.target as HTMLTextAreaElement; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 80)}px` }} />
            <button onClick={() => send()} disabled={!input.trim() || loading || !sid}
              className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm hover:shadow-md active:scale-95 disabled:opacity-30 transition-all">
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ═══ CHAT ═══ */
function ChatContent({ msgs, loading, creating, sid, title, qa, send, endRef }: {
  msgs: ChatMessage[]; loading: boolean; creating: boolean; sid: string | null; title: string
  qa: { icon: React.ReactNode; label: string; color: string; prompt: string }[]
  send: (t: string) => void; endRef: React.RefObject<HTMLDivElement | null>
}) {
  const toast = useToast()

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Copied to clipboard')
    } catch {
      toast.error('Failed to copy')
    }
  }

  const saveToNotes = async (content: string) => {
    try {
      await api.post('/api/annotations/notes', { content: `[AI Response]\n\n${content}` })
      toast.success('Saved to notes')
    } catch {
      toast.error('Failed to save')
    }
  }

  const saveToBookmarks = async (content: string) => {
    try {
      await api.post('/api/annotations/bookmarks', { label: content.substring(0, 100) + '...' })
      toast.success('Bookmarked')
    } catch {
      toast.error('Failed to bookmark')
    }
  }

  if (creating) return <div className="flex flex-col items-center justify-center py-16"><Loader2 className="h-5 w-5 animate-spin text-violet-500" /><span className="mt-2 text-xs text-text-muted">Setting up...</span></div>

  if (msgs.length === 0) return (
    <div className="px-3 py-4 space-y-4">
      <div className="rounded-xl bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-100 p-4 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 mb-2.5"><Sparkles className="h-5 w-5 text-white" /></div>
        <p className="text-sm font-semibold text-text-primary">What would you like to know?</p>
        <p className="text-xs text-text-muted mt-1">I have full context of this page</p>
      </div>
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-text-muted uppercase tracking-wider px-1">Quick actions</p>
        {qa.map((a, i) => (
          <button key={i} onClick={() => send(a.prompt)} disabled={!sid} className="flex w-full items-center gap-2.5 rounded-lg border border-border/60 px-3 py-2 text-left hover:border-violet-200 hover:bg-violet-50/30 active:scale-[0.99] disabled:opacity-50 transition-all">
            <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border ${a.color}`}>{a.icon}</span>
            <span className="text-[13px] font-medium text-text-secondary">{a.label}</span>
          </button>
        ))}
      </div>
      <div className="rounded-lg bg-surface-secondary border border-border/50 px-3 py-2.5">
        <p className="text-[11px] font-medium text-text-muted mb-1">📚 Context:</p>
        <p className="text-[11px] text-text-muted leading-relaxed line-clamp-2">{title}</p>
      </div>
    </div>
  )

  return (
    <div className="px-3 py-3 space-y-3">
      {msgs.map(m => (
        <div key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
          <div className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full ${m.role === 'user' ? 'bg-primary-600' : 'bg-gradient-to-br from-violet-500 to-purple-600'}`}>
            {m.role === 'user' ? <User className="h-3 w-3 text-white" /> : <Bot className="h-3 w-3 text-white" />}
          </div>
          <div className={`max-w-[calc(100%-40px)] ${m.role === 'user' ? 'rounded-2xl rounded-tr-sm bg-primary-600 px-3 py-2 text-white' : ''}`}>
            {m.role === 'assistant' ? (
              <div className="rounded-2xl rounded-tl-sm border border-border/50 bg-surface-secondary px-3 py-2.5 group/msg">
                <div className="prose-chat text-[13px] leading-relaxed"><RichMarkdown content={m.content} /></div>
                {/* Action buttons */}
                <div className="mt-2 flex items-center gap-1 border-t border-border/30 pt-2">
                  <button onClick={() => copyToClipboard(m.content)} className="rounded-md p-1 text-text-muted/50 hover:bg-surface-tertiary hover:text-text-secondary transition-colors" title="Copy">
                    <Copy className="h-3 w-3" />
                  </button>
                  <button onClick={() => saveToNotes(m.content)} className="rounded-md p-1 text-text-muted/50 hover:bg-surface-tertiary hover:text-violet-600 transition-colors" title="Save to notes">
                    <Pin className="h-3 w-3" />
                  </button>
                  <button onClick={() => saveToBookmarks(m.content)} className="rounded-md p-1 text-text-muted/50 hover:bg-surface-tertiary hover:text-amber-600 transition-colors" title="Bookmark">
                    <Bookmark className="h-3 w-3" />
                  </button>
                  <div className="mx-1 h-3 w-px bg-border/50" />
                  {['More detail', 'Quiz me', 'Simplify'].map(l => (
                    <button key={l} onClick={() => send(l === 'More detail' ? 'Explain in more detail.' : l === 'Quiz me' ? 'Give me a practice question.' : 'Simplify this.')}
                      className="rounded-md bg-surface px-2 py-0.5 text-[10px] font-medium text-text-muted border border-border/50 hover:border-violet-300 hover:text-violet-600 transition-colors">{l}</button>
                  ))}
                </div>
              </div>
            ) : <p className="text-[13px] leading-relaxed">{m.content}</p>}
          </div>
        </div>
      ))}
      {loading && (
        <div className="flex gap-2">
          <div className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600"><Bot className="h-3 w-3 text-white" /></div>
          <div className="rounded-2xl rounded-tl-sm border border-border/50 bg-surface-secondary px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-violet-400 [animation-delay:0ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-violet-400 [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-violet-400 [animation-delay:300ms]" />
              </div>
              <span className="text-[11px] text-text-muted">Thinking...</span>
            </div>
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  )
}

/* ═══ FLASHCARDS ═══ */
function FcContent({ cards, idx, flip, ld, onFlip, onPrev, onNext, onRegen }: {
  cards: Flashcard[]; idx: number; flip: boolean; ld: boolean
  onFlip: () => void; onPrev: () => void; onNext: () => void; onRegen: () => void
}) {
  if (ld) return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
      <p className="mt-3 text-sm font-medium text-text-primary">Generating flashcards...</p>
      <p className="text-xs text-text-muted mt-1">AI is creating study cards</p>
    </div>
  )

  if (cards.length === 0) return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 mb-3"><Layers className="h-7 w-7 text-violet-600" /></div>
      <p className="text-sm font-semibold text-text-primary">AI Flashcards</p>
      <p className="text-xs text-text-muted mt-1 mb-4">Flip-cards to test your recall</p>
      <button onClick={onRegen} className="rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:shadow-md transition-all">Generate Flashcards</button>
    </div>
  )

  const c = cards[idx]
  return (
    <div className="flex flex-col items-center px-4 py-6">
      <div className="mb-4 flex items-center gap-2 w-full">
        <div className="flex-1 h-1.5 rounded-full bg-surface-tertiary overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-500 transition-all" style={{ width: `${((idx + 1) / cards.length) * 100}%` }} />
        </div>
        <span className="text-[11px] font-medium text-text-muted">{idx + 1}/{cards.length}</span>
      </div>

      <button onClick={onFlip} className={`w-full min-h-[200px] rounded-2xl border-2 p-6 flex flex-col items-center justify-center text-center cursor-pointer select-none transition-all duration-300 ${flip ? 'border-violet-400 bg-gradient-to-br from-violet-50 to-purple-50' : 'border-border bg-white hover:border-violet-300 hover:shadow-md'}`}>
        <span className={`text-[10px] font-bold uppercase tracking-wider mb-3 ${flip ? 'text-violet-600' : 'text-text-muted'}`}>
          {flip ? '✓ Answer' : '? Question'}
        </span>
        <div className="text-sm font-medium text-text-primary leading-relaxed">
          <RichMarkdown content={flip ? c.back : c.front} />
        </div>
        {!flip && <p className="mt-4 text-[10px] text-text-muted">Click to reveal answer</p>}
      </button>

      <div className="mt-4 flex items-center gap-3 w-full">
        <button onClick={onPrev} disabled={idx === 0} className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-muted hover:bg-surface-tertiary disabled:opacity-30 transition-colors">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex-1 flex justify-center gap-1">
          {cards.map((_, i) => <div key={i} className={`h-1.5 w-1.5 rounded-full transition-colors ${i === idx ? 'bg-violet-500' : 'bg-surface-tertiary'}`} />)}
        </div>
        <button onClick={onNext} disabled={idx === cards.length - 1} className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-muted hover:bg-surface-tertiary disabled:opacity-30 transition-colors">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <button onClick={onRegen} className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-violet-600 hover:text-violet-700 transition-colors">
        <RotateCw className="h-3 w-3" /> New set
      </button>
    </div>
  )
}

/* ═══ QUIZ ═══ */
function QzContent({ qs, idx, sel, score, done, ld, mode, caseStudy, onSel, onNext, onRestart, onRegen, onResetMode }: {
  qs: QuizQuestion[]; idx: number; sel: number | null; score: number; done: boolean; ld: boolean
  mode: QuizMode | null; caseStudy: CaseStudy | null
  onSel: (i: number) => void; onNext: () => void; onRestart: () => void
  onRegen: (mode?: QuizMode) => void; onResetMode: () => void
}) {
  const [vignetteCollapsed, setVignetteCollapsed] = useState(false)

  if (ld) return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
      <p className="mt-3 text-sm font-medium text-text-primary">
        {mode === 'case_study' ? 'Creating case study...' : 'Generating quiz...'}
      </p>
      <p className="text-xs text-text-muted mt-1">
        {mode === 'case_study' ? 'Building a realistic CFA vignette' : 'Creating CFA-style questions'}
      </p>
    </div>
  )

  /* Mode selector - shown when no mode selected and no questions */
  if (!mode && qs.length === 0) return (
    <div className="px-4 py-6 space-y-4">
      <div className="text-center mb-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 mb-2"><Brain className="h-6 w-6 text-emerald-600" /></div>
        <p className="text-sm font-bold text-text-primary">Choose Quiz Type</p>
        <p className="text-[11px] text-text-muted mt-0.5">Select your practice format</p>
      </div>

      <button onClick={() => onRegen('quick')}
        className="w-full rounded-xl border-2 border-border p-4 text-left hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-emerald-100 group-hover:bg-emerald-200 transition-colors">
            <Zap className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary">Quick Quiz</p>
            <p className="text-[11px] text-text-muted mt-0.5 leading-relaxed">5 standalone MCQs testing individual concepts. Fast and focused review.</p>
            <div className="mt-2 flex gap-1.5">
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">5 Questions</span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">~3 min</span>
            </div>
          </div>
        </div>
      </button>

      <button onClick={() => onRegen('case_study')}
        className="w-full rounded-xl border-2 border-border p-4 text-left hover:border-violet-400 hover:bg-violet-50/30 transition-all group">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-violet-100 group-hover:bg-violet-200 transition-colors">
            <BookOpen className="h-5 w-5 text-violet-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary">📋 Case Study</p>
            <p className="text-[11px] text-text-muted mt-0.5 leading-relaxed">CFA exam-style vignette with linked questions. A realistic scenario with data analysis.</p>
            <div className="mt-2 flex gap-1.5">
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">4 Linked Qs</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">Exam-style</span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">~5 min</span>
            </div>
          </div>
        </div>
      </button>
    </div>
  )

  /* Empty state for specific mode */
  if (qs.length === 0) return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 mb-3"><Brain className="h-7 w-7 text-emerald-600" /></div>
      <p className="text-sm font-semibold text-text-primary">{mode === 'case_study' ? 'Case Study Quiz' : 'Quick Quiz'}</p>
      <p className="text-xs text-text-muted mt-1 mb-4">Test yourself with CFA-style questions</p>
      <button onClick={() => onRegen(mode || 'quick')} className="rounded-lg bg-gradient-to-r from-emerald-600 to-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:shadow-md transition-all">Start Quiz</button>
    </div>
  )

  if (done) {
    const pct = Math.round((score / qs.length) * 100)
    const emoji = pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '📚'
    return (
      <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
        <span className="text-4xl mb-3">{emoji}</span>
        <p className="text-lg font-bold text-text-primary">{score}/{qs.length} Correct</p>
        <p className="text-sm text-text-muted mt-1">{pct}% — {pct >= 80 ? 'Excellent!' : pct >= 60 ? 'Good job!' : 'Keep studying!'}</p>
        {mode === 'case_study' && <span className="mt-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">📋 Case Study</span>}
        <div className="mt-2 h-2 w-48 rounded-full bg-surface-tertiary overflow-hidden">
          <div className={`h-full rounded-full transition-all ${pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-6 flex gap-2 flex-wrap justify-center">
          <button onClick={onRestart} className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-text-secondary hover:bg-surface-tertiary transition-colors">
            <RotateCw className="h-3 w-3" /> Retry
          </button>
          <button onClick={() => onRegen(mode || 'quick')} className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 px-3 py-2 text-xs font-medium text-white shadow-sm hover:shadow-md transition-all">
            <Sparkles className="h-3 w-3" /> New {mode === 'case_study' ? 'Case' : 'Quiz'}
          </button>
          <button onClick={onResetMode} className="flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 transition-colors">
            Switch Type
          </button>
        </div>
      </div>
    )
  }

  const q = qs[idx]
  const answered = sel !== null
  const isCaseStudy = mode === 'case_study' && caseStudy

  return (
    <div className="px-4 py-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isCaseStudy && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-700 uppercase">Case Study</span>}
          <span className="text-[11px] font-medium text-text-muted">Question {idx + 1} of {qs.length}</span>
        </div>
        <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">Score: {score}/{idx + (answered ? 1 : 0)}</span>
      </div>

      <div className="mb-4 h-1.5 rounded-full bg-surface-tertiary overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-500 transition-all" style={{ width: `${((idx + (answered ? 1 : 0)) / qs.length) * 100}%` }} />
      </div>

      {/* Case Study Vignette */}
      {isCaseStudy && (
        <div className="mb-4 rounded-xl border-2 border-violet-200 bg-gradient-to-br from-violet-50/80 to-purple-50/50 overflow-hidden">
          <button onClick={() => setVignetteCollapsed(!vignetteCollapsed)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-violet-100/30 transition-colors">
            <div className="flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5 text-violet-600" />
              <span className="text-[12px] font-bold text-violet-800">Case Study Vignette</span>
            </div>
            <ChevronRight className={`h-3.5 w-3.5 text-violet-500 transition-transform ${vignetteCollapsed ? '' : 'rotate-90'}`} />
          </button>
          {!vignetteCollapsed && (
            <div className="px-4 pb-3 border-t border-violet-200/50">
              <div className="mt-2.5 text-[12px] text-text-primary leading-[1.7] prose-sm">
                <RichMarkdown content={caseStudy!.vignette} />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mb-4 rounded-xl bg-surface-secondary border border-border/50 p-4">
        <div className="text-[13px] font-medium text-text-primary leading-relaxed">
          <RichMarkdown content={q.question} />
        </div>
      </div>

      <div className="space-y-2">
        {q.options.map((opt, i) => {
          let style = 'border-border hover:border-violet-300 hover:bg-violet-50/30 cursor-pointer'
          if (answered) {
            if (i === q.correctIndex) style = 'border-emerald-400 bg-emerald-50'
            else if (i === sel) style = 'border-red-400 bg-red-50'
            else style = 'border-border opacity-50'
          }
          return (
            <button key={i} onClick={() => onSel(i)} disabled={answered}
              className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left text-[13px] transition-all ${style}`}>
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-bold">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 text-text-primary"><RichMarkdown content={opt} /></span>
              {answered && i === q.correctIndex && <Check className="h-4 w-4 text-emerald-600" />}
              {answered && i === sel && i !== q.correctIndex && <X className="h-4 w-4 text-red-600" />}
            </button>
          )
        })}
      </div>

      {answered && (
        <div className={`mt-3 rounded-xl p-3 border ${sel === q.correctIndex ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
          <p className={`text-[12px] font-semibold mb-1 ${sel === q.correctIndex ? 'text-emerald-800' : 'text-amber-800'}`}>
            {sel === q.correctIndex ? '✓ Correct!' : '✗ Incorrect'}
          </p>
          <div className="text-[12px] text-text-secondary"><RichMarkdown content={q.explanation} /></div>
        </div>
      )}

      {answered && (
        <button onClick={onNext}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-2.5 text-sm font-medium text-white shadow-sm hover:shadow-md transition-all">
          {idx + 1 >= qs.length ? 'See Results' : 'Next Question'}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
