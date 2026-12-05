import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Download, FileText, Loader2, Trash2 } from 'lucide-react';
import { api } from '../services/api';

const SECTION_OPTIONS = [
  { id: 'title', label: 'Document Title & Metadata' },
  { id: 'executive_summary', label: 'Executive Summary' },
  { id: 'detailed_summary', label: 'Detailed Summary' },
  { id: 'key_points', label: 'Important Key Points' },
  { id: 'definitions', label: 'Important Definitions' },
  { id: 'extracted_info', label: 'Extracted Information (Entities, Dates, Stats, Action Items)' },
  { id: 'quiz', label: 'Quiz Questions & Explanations' },
  { id: 'flashcards', label: 'Study Flashcards' },
  { id: 'source_references', label: 'Source Page References' },
];

export default function ExportCenterPage() {
  const [searchParams] = useSearchParams();
  const initialDocId = searchParams.get('doc') || '';

  const [docs, setDocs] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(initialDocId);
  const [selectedSections, setSelectedSections] = useState(SECTION_OPTIONS.map((s) => s.id));
  const [history, setHistory] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.listDocuments(), api.getExportHistory()])
      .then(([d, h]) => {
        setDocs(d);
        setHistory(h);
        if (!selectedDocId && d.length > 0) setSelectedDocId(d[0].id);
      })
      .catch(() => {});
  }, []);

  const toggleSection = (id) => {
    setSelectedSections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerate = async () => {
    if (!selectedDocId || selectedSections.length === 0) return;
    setGenerating(true);
    setError('');
    try {
      const record = await api.createPdfExport(selectedDocId, selectedSections);
      setHistory((prev) => [record, ...prev]);
      window.open(api.getExportDownloadUrl(record.id), '_blank');
    } catch (err) {
      setError(err.message || 'Failed to generate PDF report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteExport = async (id) => {
    await api.deleteExport(id);
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="max-w-6xl mx-auto p-6 sm:p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Export Center</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Compile customizable, publication-ready ReportLab PDF reports and manage past downloads.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Builder */}
        <div className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1.5">Select Document</label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              <option value="">Choose a document...</option>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.page_count}p)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-500">Report Sections to Include</label>
              <button
                type="button"
                onClick={() =>
                  setSelectedSections(
                    selectedSections.length === SECTION_OPTIONS.length
                      ? ['title']
                      : SECTION_OPTIONS.map((s) => s.id)
                  )
                }
                className="text-xs text-brand-500 hover:underline"
              >
                {selectedSections.length === SECTION_OPTIONS.length ? 'Minimal' : 'Select All'}
              </button>
            </div>

            <div className="space-y-2">
              {SECTION_OPTIONS.map((sec) => {
                const checked = selectedSections.includes(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left text-xs transition-colors ${
                      checked
                        ? 'border-brand-500/40 bg-brand-500/10 text-zinc-900 dark:text-zinc-100'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        checked ? 'bg-brand-600 border-brand-600 text-white' : 'border-zinc-400'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                    <span className="font-medium">{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 flex items-center gap-2 text-xs text-red-500">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            onClick={handleGenerate}
            disabled={generating || !selectedDocId || selectedSections.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold disabled:opacity-50"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{generating ? 'Compiling PDF Report...' : 'Generate & Download PDF'}</span>
          </button>
        </div>

        {/* Download History */}
        <div className="lg:col-span-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 space-y-4">
          <h2 className="text-sm font-semibold">Download History ({history.length})</h2>

          {history.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No PDF reports generated yet. Select a document and click Generate.
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-brand-500/10 text-brand-500 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.document_title}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{item.filename}</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {(item.file_size_bytes / 1024).toFixed(1)} KB • {item.sections?.length || 0} sections •{' '}
                        {new Date(item.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={api.getExportDownloadUrl(item.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white"
                      title="Download PDF"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      onClick={() => handleDeleteExport(item.id)}
                      className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-500"
                      title="Delete export"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
