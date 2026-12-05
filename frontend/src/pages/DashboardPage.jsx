import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { api } from '../services/api';
import UploadModal from '../components/UploadModal';

const SOURCE_ICON = {
  pdf: FileText,
  docx: FileText,
  txt: FileText,
  url: Globe,
  text: Type,
};

export default function DashboardPage() {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();

  const fetchDocs = async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listDocuments(q);
      setDocuments(data);
    } catch (err) {
      setError(err.message || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => fetchDocs(search), 180);
    return () => clearTimeout(timer);
  }, [search]);

  const handleDelete = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    await api.deleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const totalWords = documents.reduce((sum, d) => sum + (d.word_count || 0), 0);
  const totalPages = documents.reduce((sum, d) => sum + (d.page_count || 0), 0);

  return (
    <div className="max-w-6xl mx-auto p-6 sm:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Knowledge Dashboard</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Upload documents, monitor processing history, and jump straight into any AI workspace.
          </p>
        </div>

        <button
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Documents', value: documents.length },
          { label: 'Indexed Pages', value: totalPages.toLocaleString() },
          { label: 'Analyzed Words', value: totalWords.toLocaleString() },
          { label: 'Quick Compare', value: 'Side-by-Side', link: '/compare' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4"
          >
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{stat.label}</p>
            {stat.link ? (
              <Link
                to={stat.link}
                className="mt-1 inline-flex items-center gap-1 text-base font-semibold text-brand-500 hover:underline"
              >
                {stat.value} <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <p className="mt-1 text-xl font-semibold tracking-tight">{stat.value}</p>
            )}
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search documents by title or filename..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
        />
      </div>

      {/* Document List */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-500">
          {error}
        </div>
      ) : documents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold">No documents yet</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
              Upload a PDF, Word file, text document, article URL, or paste study notes to unlock summaries, RAG chat, flashcards, and mind maps.
            </p>
          </div>
          <button
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add First Document
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {documents.map((doc) => {
            const Icon = SOURCE_ICON[doc.source_type] || FileText;
            return (
              <div
                key={doc.id}
                onClick={() => navigate(`/workspace/${doc.id}`)}
                className="group cursor-pointer rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 hover:border-brand-500/50 transition-all space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold truncate group-hover:text-brand-500 transition-colors">
                        {doc.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                        <span className="uppercase font-mono">{doc.source_type}</span>
                        <span>•</span>
                        <span>{doc.page_count} pages</span>
                        <span>•</span>
                        <span>{doc.word_count.toLocaleString()} words</span>
                        {doc.ocr_used && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 font-medium">
                            OCR
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleDelete(e, doc.id)}
                    title="Delete document"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {doc.preview_text}
                </p>

                {/* Quick Access Feature Pills */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { tab: 'summary', label: 'Summary', icon: Sparkles },
                      { tab: 'chat', label: 'Chat', icon: MessageSquare },
                      { tab: 'flashcards', label: 'Cards', icon: Layers },
                      { tab: 'mindmap', label: 'Map', icon: Network },
                      { tab: 'quiz', label: 'Quiz', icon: HelpCircle },
                    ].map(({ tab, label, icon: TabIcon }) => (
                      <Link
                        key={tab}
                        to={`/workspace/${doc.id}?tab=${tab}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800/80 hover:bg-brand-500/15 hover:text-brand-500 transition-colors"
                      >
                        <TabIcon className="w-3 h-3" />
                        {label}
                      </Link>
                    ))}
                  </div>
                  <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(doc.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={(created) => navigate(`/workspace/${created.id}`)}
      />
    </div>
  );
}
