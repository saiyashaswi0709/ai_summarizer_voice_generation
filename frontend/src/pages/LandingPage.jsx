import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  FileCheck2,
  GitCompare,
  HelpCircle,
  Layers,
  MessageSquare,
  Network,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Multi-Mode Summarization',
    desc: 'Switch between quick briefs, detailed analyses, chapter-wise breakdowns, and bullet syntheses.',
  },
  {
    icon: Volume2,
    title: 'Natural Audio Summaries',
    desc: 'Listen on the go with speed controls, voice selection, scrubbing, and live sentence highlighting.',
  },
  {
    icon: MessageSquare,
    title: 'RAG Document Chat',
    desc: 'Ask follow-up questions and get page-cited answers strictly grounded in your uploaded files.',
  },
  {
    icon: Layers,
    title: 'Active-Recall Flashcards',
    desc: 'Interactive flip cards with shuffle, confidence tracking, and revision filtering.',
  },
  {
    icon: Network,
    title: 'Interactive Mind Maps',
    desc: 'Explore hierarchical concept graphs with zoom, pan, branch collapse, and PNG/PDF export.',
  },
  {
    icon: HelpCircle,
    title: 'Adaptive Quizzes & Extraction',
    desc: 'Auto-generate MCQ assessments plus structured definitions, formulas, dates, and action items.',
  },
  {
    icon: GitCompare,
    title: 'Document Comparison',
    desc: 'Compare two documents side-by-side to uncover similarities, differences, and missing clauses.',
  },
  {
    icon: FileCheck2,
    title: 'Professional PDF Reports',
    desc: 'Compile customizable ReportLab PDF knowledge briefs with the exact sections you need.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Ingest Any Source',
    desc: 'Upload PDFs (including scanned OCR), DOCX, TXT, paste notes, or extract clean web articles.',
  },
  {
    step: '02',
    title: 'Nemotron 3 Ultra Analysis',
    desc: 'Documents are chunked with page metadata and analyzed via OpenRouter with strict JSON validation.',
  },
  {
    step: '03',
    title: 'Interact, Listen & Export',
    desc: 'Chat with citations, study with flashcards & mind maps, take quizzes, or export a custom PDF.',
  },
];

export default function LandingPage() {
  const { theme, setTheme } = useAppTheme();

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 dark:border-zinc-800/70 bg-white/80 dark:bg-[#09090b]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center text-white">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-semibold tracking-tight">FolioMind AI</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              Open Workspace <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden pt-20 pb-24 px-6">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.14),_transparent_55%)]" />
        <div className="max-w-4xl mx-auto text-center relative space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-brand-500/25 bg-brand-500/10 text-brand-600 dark:text-brand-300 text-xs font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Powered by NVIDIA Nemotron 3 Ultra via OpenRouter
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.1]"
          >
            Turn dense documents into{' '}
            <span className="bg-gradient-to-r from-brand-500 to-violet-500 bg-clip-text text-transparent">
              interactive knowledge
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed"
          >
            Upload PDFs, DOCX files, notes, or article URLs. Generate structured summaries, listen with text-to-speech, chat with page citations, explore mind maps, and master concepts with flashcards and quizzes.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex flex-wrap items-center justify-center gap-3 pt-2"
          >
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold shadow-glow transition-all"
            >
              Launch Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/compare"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium transition-colors"
            >
              <GitCompare className="w-4 h-4 text-brand-500" />
              Compare Two Documents
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="text-center max-w-xl mx-auto mb-12 space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Everything required to understand faster</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Designed as an end-to-end learning & research workspace—not a single-box summarizer.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800/90 bg-white dark:bg-zinc-900/50 p-5 space-y-3 hover:border-brand-500/40 transition-colors"
            >
              <div className="w-9 h-9 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-8 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-xl font-bold tracking-tight">How FolioMind works</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                From raw file or URL to structured, citable knowledge in seconds.
              </p>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" /> Start analyzing now
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map((item) => (
              <div key={item.step} className="space-y-2">
                <span className="font-mono text-xs font-semibold text-brand-500">{item.step}</span>
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 py-8 px-6 text-center text-xs text-zinc-500">
        FolioMind AI — Document Intelligence &amp; Learning Platform
      </footer>
    </div>
  );
}
