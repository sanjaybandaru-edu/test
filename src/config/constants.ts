import type { Status } from '@/types'

export const KANBAN_COLUMNS: { id: Status; label: string; hint: string }[] = [
  { id: 'todo', label: 'Backlog', hint: 'Not started yet' },
  { id: 'in_progress', label: 'In Progress', hint: 'Actively studying' },
  { id: 'review', label: 'Revision', hint: 'Need extra passes' },
  { id: 'mastered', label: 'Mastered', hint: 'Exam-ready confidence' },
]

export const LEVELS = ['Level I', 'Level II', 'Level III'] as const

export const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'Quantitative Methods': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Economics: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'Corporate Issuers': { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  'Financial Statement Analysis': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Equity: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  'Fixed Income': { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200' },
  Derivatives: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  'Alternative Investments': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  'Portfolio Management': { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  Ethics: { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' },
}

export const SUBJECT_CHART_COLORS: Record<string, string> = {
  'Quantitative Methods': '#3b82f6',
  Economics: '#10b981',
  'Corporate Issuers': '#8b5cf6',
  'Financial Statement Analysis': '#f59e0b',
  Equity: '#f43f5e',
  'Fixed Income': '#06b6d4',
  Derivatives: '#f97316',
  'Alternative Investments': '#6366f1',
  'Portfolio Management': '#14b8a6',
  Ethics: '#64748b',
}

// CFA exam weight ranges by subject
export const SUBJECT_WEIGHTS: Record<string, string> = {
  'Quantitative Methods': '6–9%',
  Economics: '6–9%',
  'Corporate Issuers': '6–9%',
  'Financial Statement Analysis': '11–14%',
  Equity: '11–14%',
  'Fixed Income': '11–14%',
  Derivatives: '5–8%',
  'Alternative Investments': '5–8%',
  'Portfolio Management': '5–8%',
  Ethics: '15–20%',
}

// Subject list with IDs for routing
export const SUBJECTS: { id: string; name: string; folder: string }[] = [
  { id: 'quant', name: 'Quantitative Methods', folder: 'V1_Quant' },
  { id: 'econ', name: 'Economics', folder: 'V2_Econ' },
  { id: 'ci', name: 'Corporate Issuers', folder: 'V3_CI' },
  { id: 'fsa', name: 'Financial Statement Analysis', folder: 'V4_FSA' },
  { id: 'equity', name: 'Equity', folder: 'V5_Equity' },
  { id: 'fi', name: 'Fixed Income', folder: 'V6_FI' },
  { id: 'deriv', name: 'Derivatives', folder: 'V7_Deriv' },
  { id: 'alts', name: 'Alternative Investments', folder: 'V8_Alts' },
  { id: 'pm', name: 'Portfolio Management', folder: 'V9_PM' },
  { id: 'ethics', name: 'Ethics', folder: 'V10_Ethics' },
]

// Folder mapping for subjects
export const SUBJECT_FOLDERS: Record<string, string> = {
  'Quantitative Methods': 'V1_Quant',
  Economics: 'V2_Econ',
  'Corporate Issuers': 'V3_CI',
  'Financial Statement Analysis': 'V4_FSA',
  Equity: 'V5_Equity',
  'Fixed Income': 'V6_FI',
  Derivatives: 'V7_Deriv',
  'Alternative Investments': 'V8_Alts',
  'Portfolio Management': 'V9_PM',
  Ethics: 'V10_Ethics',
}