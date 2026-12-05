import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Download,
  FileSearch,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import SummaryTab from '../components/workspace/SummaryTab';
import ChatTab from '../components/workspace/ChatTab';
import FlashcardsTab from '../components/workspace/FlashcardsTab';
import MindMapTab from '../components/workspace/MindMapTab';
import QuizTab from '../components/workspace/QuizTab';
import ExtractionTab from '../components/workspace/ExtractionTab';

const TABS = [
  { id: 'summary', label: 'Summary & Audio', icon: Sparkles },
  { id: 'chat', label: 'AI Chat (RAG)', icon: MessageSquare },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'mindmap', label: 'Mind Map', icon: Network },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'extractions', label: 'Extractions', icon: FileSearch },
];

export default function WorkspacePage() {
  const { docId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'summary';

  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [selectedPage, setSelectedPage] = useState(1);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .getDocument(docId)
      .then((data) => {
        setDoc(data);
        setSelectedPage(1);
      })
      .catch((err) => setError(err.message || 'Document not found.'))
      .finally(() => setLoading(false));
  }, [docId]);

  const setTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  const handleJumpToPage = (pageNum) => {
    setSelectedPage(pageNum);
    setShowPreview(true);
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-brand-500" />
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center space-y-4">
        <p className="text-sm text-red-500">{error || 'Document unavailable.'}</p>
        <Link to="/dashboard" className="text-xs font-medium text-brand-500 hover:underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const currentPageObj = doc.pages?.find((p) => p.page_number === selectedPage) || doc.pages?.[0];

  return (
    <div className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight truncate">{doc.title}</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {doc.source_type.toUpperCase()} • {doc.page_count} pages • {doc.word_count.toLocaleString()} words
              {doc.ocr_used ? ' • OCR Extracted' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {showPreview ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            <span className="hidden sm:inline">{showPreview ? 'Hide Source' : 'Show Source'}</span>
          </button>

          <Link
            to={`/exports?doc=${doc.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </Link>
        </div>
      </div>

      {doc.error_message && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{doc.error_message}</span>
        </div>
      )}

      {/* Workspace Split */}
      <div className={`grid gap-6 ${showPreview ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
        {/* Left: Document Preview */}
        {showPreview && (
          <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 flex flex-col h-[740px] overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-950/60">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <BookOpen className="w-4 h-4 text-brand-500" />
                <span>Document Preview</span>
              </div>
              <select
                aria-label="Select page"
                value={selectedPage}
                onChange={(e) => setSelectedPage(Number(e.target.value))}
                className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono"
              >
                {(doc.pages || []).map((p) => (
                  <option key={p.page_number} value={p.page_number}>
                    Page {p.page_number}
                  </option>
                ))}
              </select>
            </div>

            {currentPageObj?.section_title && (
              <div className="px-4 py-2 border-b border-zinc-100 dark:border-zinc-800/70 text-[11px] font-medium text-brand-600 dark:text-brand-400 bg-brand-500/5 truncate">
                Section: {currentPageObj.section_title}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap font-normal">
              {currentPageObj?.text || 'No preview text available for this page.'}
            </div>
          </div>
        )}

        {/* Right: AI Tabs */}
        <div className={`${showPreview ? 'lg:col-span-8' : ''} space-y-5 min-w-0`}>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                  activeTab === id
                    ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                    : 'bg-white dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {activeTab === 'summary' && <SummaryTab docId={doc.id} onSelectPage={handleJumpToPage} />}
          {activeTab === 'chat' && (
            <ChatTab docId={doc.id} pageCount={doc.page_count} onSelectPage={handleJumpToPage} />
          )}
          {activeTab === 'flashcards' && <FlashcardsTab docId={doc.id} onSelectPage={handleJumpToPage} />}
          {activeTab === 'mindmap' && (
            <MindMapTab docId={doc.id} docTitle={doc.title} onSelectPage={handleJumpToPage} />
          )}
          {activeTab === 'quiz' && <QuizTab docId={doc.id} onSelectPage={handleJumpToPage} />}
          {activeTab === 'extractions' && <ExtractionTab docId={doc.id} onSelectPage={handleJumpToPage} />}
        </div>
      </div>
    </div>
  );
}
