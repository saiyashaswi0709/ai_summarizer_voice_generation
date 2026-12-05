import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Download,
  GitCompare,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/compare', label: 'Compare Docs', icon: GitCompare },
  { to: '/exports', label: 'Export Center', icon: Download },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }) {
  const { theme, setTheme, health } = useAppTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const isAiReady = health?.ai?.configured;

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-zinc-200 dark:border-zinc-800/80 bg-white/80 dark:bg-[#0c0c0f]/90 backdrop-blur-md sticky top-0 h-screen">
        <div className="p-5 flex items-center justify-between border-b border-zinc-200/70 dark:border-zinc-800/70">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-sm block leading-none">FolioMind</span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Document Intelligence</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          {location.pathname.startsWith('/workspace/') && (
            <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800/80">
              <div className="px-3 py-2 rounded-lg bg-zinc-100/80 dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5 text-brand-500" />
                <span>Active Workspace</span>
              </div>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-zinc-200/70 dark:border-zinc-800/70 space-y-3">
          <div className="rounded-lg bg-zinc-100/80 dark:bg-zinc-900/90 border border-zinc-200/70 dark:border-zinc-800 p-3">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">AI Engine</span>
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  isAiReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isAiReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {isAiReady ? 'Ready' : 'Key Needed'}
              </span>
            </div>
            <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
              {health?.ai?.model || 'nemotron-3-ultra'}
            </p>
          </div>

          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition-colors"
          >
            <span className="text-zinc-600 dark:text-zinc-400">
              {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </span>
            {theme === 'dark' ? <Moon className="w-3.5 h-3.5 text-brand-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
          </button>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-[#0c0c0f]/90 backdrop-blur-md">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center text-white">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm">FolioMind</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800"
            >
              {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="lg:hidden border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0c0c0f] p-3 space-y-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        )}

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
