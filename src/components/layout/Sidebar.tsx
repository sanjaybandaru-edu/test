import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Columns3,
  BookOpen,
  Brain,
  BarChart3,
  MessageSquare,
  Bookmark,
  StickyNote,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Sparkles,
  Target,
  Shield,
  AlertTriangle,
  Search,
  Calendar,
} from 'lucide-react'

const NAV_SECTIONS = [
  {
    label: 'Main',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/study-plan', icon: Sparkles, label: 'Daily Plan' },
      { to: '/kanban', icon: Columns3, label: 'Kanban Board' },
      { to: '/subjects', icon: BookOpen, label: 'Subjects' },
    ],
  },
  {
    label: 'Learn',
    items: [
      { to: '/quiz', icon: Brain, label: 'Quizzes' },
      { to: '/assistant', icon: MessageSquare, label: 'AI Assistant' },
      { to: '/weakness', icon: Shield, label: 'Weakness Radar' },
    ],
  },
  {
    label: 'Track',
    items: [
      { to: '/goals', icon: Target, label: 'Weekly Goals' },
      { to: '/mistakes', icon: AlertTriangle, label: 'Mistake Journal' },
      { to: '/calendar', icon: Calendar, label: 'Revision Calendar' },
    ],
  },
  {
    label: 'Library',
    items: [
      { to: '/bookmarks', icon: Bookmark, label: 'Bookmarks' },
      { to: '/notes', icon: StickyNote, label: 'Notes' },
      { to: '/search', icon: Search, label: 'Smart Search' },
      { to: '/analytics', icon: BarChart3, label: 'Analytics' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
]

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside
      className={`fixed left-0 top-0 z-30 flex h-screen flex-col bg-sidebar transition-all duration-300 ease-in-out ${
        collapsed ? 'w-[68px]' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-white/[0.06] px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md shadow-indigo-500/20">
          <GraduationCap className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <span className="text-base font-bold tracking-tight text-white">
              CFA <span className="text-primary-400">Mastery</span>
            </span>
          </div>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-4">
            {!collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-indigo-400/60">
                {section.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-r from-primary-600/20 to-purple-600/10 text-white shadow-sm shadow-primary-500/10'
                          : 'text-sidebar-text hover:bg-white/[0.04] hover:text-white'
                      } ${collapsed ? 'justify-center px-0' : ''}`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                          isActive
                            ? 'bg-primary-500/20 text-primary-400'
                            : 'text-sidebar-text group-hover:text-primary-400'
                        }`}>
                          <item.icon className="h-[18px] w-[18px]" />
                        </div>
                        {!collapsed && <span>{item.label}</span>}
                        {isActive && !collapsed && (
                          <div className="ml-auto h-1.5 w-1.5 rounded-full bg-primary-400" />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pro badge area */}
      {!collapsed && (
        <div className="mx-3 mb-3 rounded-xl border border-primary-500/20 bg-gradient-to-r from-primary-900/50 to-purple-900/50 p-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary-400" />
            <span className="text-xs font-semibold text-primary-300">AI-Powered</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-indigo-300/70">
            Generate content from PDFs with Gemini AI
          </p>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="flex h-12 items-center justify-center border-t border-white/[0.06] text-sidebar-text transition-all hover:bg-white/[0.04] hover:text-white"
      >
        {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
      </button>
    </aside>
  )
}