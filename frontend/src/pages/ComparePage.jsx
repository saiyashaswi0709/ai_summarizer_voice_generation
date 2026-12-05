import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, GitCompare, Loader2, Plus, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import UploadModal from '../components/UploadModal';

export default function ComparePage() {
  const [docs, setDocs] = useState([]);
  const [docAId, setDocAId] = useState('');
  const [docBId, setDocBId] = useState('');
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadData = async () => {
    const [d, h] = await Promise.all([api.listDocuments(), api.getComparisonHistory()]);
    setDocs(d);
    setHistory(h);
    if (d.length >= 2) {
      setDocAId((prev) => prev || d[0].id);
      setDocBId((prev) => prev || d[1].id);
    }
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleCompare = async () => {
    if (!docAId || !docBId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.compareDocuments(docAId, docBId);
      setReport(res);
      setHistory((prev) => [res, ...prev]);
    } catch (err) {
      setError(err.message || 'Failed to compare documents.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Document Comparison</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Compare two documents to surface similarities, differences, missing clauses, and key changes.
          </p>
        </div>
        <button
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <Plus className="w-4 h-4" /> Upload Document
        </button>
      </div>

      {/* Selector Bar */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 grid md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5">
          <label className="block text-xs font-medium text-zinc-500 mb-1.5">Document A (Baseline)</label>
          <select
            value={docAId}
            onChange={(e) => setDocAId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
          >
            <option value="">Select first document...</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.page_count}p)
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-5">
          <label className="block text-xs font-medium text-zinc-500 mb-1.5">Document B (Comparison)</label>
          <select
            value={docBId}
            onChange={(e) => setDocBId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
          >
            <option value="">Select second document...</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} ({d.page_count}p)
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <button
            onClick={handleCompare}
            disabled={loading || !docAId || !docBId || docAId === docBId}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
            <span>Compare</span>
          </button>
        </div>
      </div>

      {docAId && docBId && docAId === docBId && (
        <p className="text-xs text-amber-500">Select two distinct documents to run a comparison.</p>
      )}

      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex items-center gap-2 text-sm text-red-500">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Comparing documents with Nemotron 3 Ultra...</p>
        </div>
      )}

      {!loading && report && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-brand-500/25 bg-brand-500/5 p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400">
              <Sparkles className="w-4 h-4" />
              <span>
                {report.doc_a_title} vs {report.doc_b_title}
              </span>
            </div>
            <h2 className="text-base font-semibold">Executive Comparison Overview</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">{report.executive_overview}</p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Similarities ({report.similarities?.length || 0})
              </h3>
              <div className="space-y-3">
                {report.similarities?.map((item, i) => (
                  <div key={i} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800 text-xs space-y-1">
                    <p className="font-semibold">{item.topic}</p>
                    <p className="text-zinc-600 dark:text-zinc-400">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-amber-600 dark:text-amber-400">
                Key Differences ({report.differences?.length || 0})
              </h3>
              <div className="space-y-3">
                {report.differences?.map((item, i) => (
                  <div key={i} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800 text-xs space-y-1">
                    <p className="font-semibold">{item.topic}</p>
                    <p className="text-zinc-600 dark:text-zinc-400">{item.detail}</p>
                    {(item.doc_a_reference || item.doc_b_reference) && (
                      <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-zinc-500">
                        <span>A: {item.doc_a_reference}</span>
                        <span>B: {item.doc_b_reference}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Missing in {report.doc_a_title}</h3>
              {report.missing_in_a?.length ? (
                <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                  {report.missing_in_a.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-400">No major omissions detected.</p>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Missing in {report.doc_b_title}</h3>
              {report.missing_in_b?.length ? (
                <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                  {report.missing_in_b.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-400">No major omissions detected.</p>
              )}
            </div>
          </div>

          {report.important_changes?.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-2.5">
              <h3 className="text-sm font-semibold">Important Changes</h3>
              <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                {report.important_changes.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 space-y-2">
            <h3 className="text-sm font-semibold">Full Comparison Report</h3>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
              {report.synthesis_report}
            </p>
          </div>
        </div>
      )}

      {/* Past Comparisons */}
      {history.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-500">Recent Comparisons</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {history.slice(0, 6).map((item, idx) => (
              <button
                key={item.id || idx}
                onClick={() => setReport(item)}
                className="text-left p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 hover:border-brand-500/40 transition-colors"
              >
                <p className="text-xs font-semibold truncate">
                  {item.doc_a_title} ↔ {item.doc_b_title}
                </p>
                <p className="text-[11px] text-zinc-500 line-clamp-2 mt-1">{item.executive_overview}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={(created) => {
          setDocs((prev) => [created, ...prev]);
          if (!docAId) setDocAId(created.id);
          else setDocBId(created.id);
        }}
      />
    </div>
  );
}
