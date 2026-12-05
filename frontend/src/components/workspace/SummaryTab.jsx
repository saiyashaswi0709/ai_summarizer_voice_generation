import React, { useEffect, useState } from 'react';
import { AlertCircle, BookMarked, Clock, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useAppTheme } from '../../context/ThemeContext';
import AudioPlayer from './AudioPlayer';

const STYLES = [
  { id: 'quick', label: 'Quick' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'comprehensive', label: 'Comprehensive' },
  { id: 'chapter_wise', label: 'Chapter-wise' },
  { id: 'bullet_point', label: 'Bullet-point' },
];

export default function SummaryTab({ docId, onSelectPage }) {
  const { preferences } = useAppTheme();
  const [style, setStyle] = useState(preferences?.default_summary_style || 'detailed');
  const [artifact, setArtifact] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadSummary = async (selectedStyle, force = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.summarize(docId, selectedStyle, force);
      setArtifact(res);
    } catch (err) {
      setError(err.message || 'Failed to generate summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary(style, false);
  }, [docId, style]);

  const data = artifact?.data;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          {STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => setStyle(s.id)}
              disabled={loading}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                style === s.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => loadSummary(style, true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Regenerate</span>
        </button>
      </div>

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-10 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Analyzing document with NVIDIA Nemotron 3 Ultra...</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Generating structured {style.replace('_', ' ')} synthesis and speech script.
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-start gap-3 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="font-medium">{error}</p>
            <button
              onClick={() => loadSummary(style, true)}
              className="text-xs underline font-medium"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {data && !loading && (
        <div className="space-y-6">
          {/* Audio Player */}
          <AudioPlayer
            text={data.tts_script || `${data.title}. ${data.overview}`}
            title="Listen to Summary"
          />

          {/* Overview Card */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400">
                <Sparkles className="w-3 h-3" />
                {style.replace('_', ' ').toUpperCase()} SUMMARY
              </span>
              <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {data.reading_time_minutes || 2} min read
                </span>
                {artifact.model_used && (
                  <span className="font-mono text-[11px] hidden sm:inline">{artifact.model_used}</span>
                )}
              </div>
            </div>
            <h2 className="text-xl font-semibold tracking-tight">{data.title}</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">{data.overview}</p>
          </div>

          {/* Key Takeaways */}
          {data.key_takeaways?.length > 0 && (
            <div className="rounded-2xl border border-brand-500/20 bg-brand-500/5 p-6 space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2 text-brand-700 dark:text-brand-300">
                <BookMarked className="w-4 h-4" />
                Key Takeaways
              </h3>
              <ul className="space-y-2">
                {data.key_takeaways.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                    <span className="w-5 h-5 rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-400 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sections */}
          <div className="space-y-4">
            {data.sections?.map((sec, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{sec.heading}</h3>
                    {sec.subheading && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{sec.subheading}</p>
                    )}
                  </div>
                  {sec.page_references?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {sec.page_references.map((p) => (
                        <button
                          key={p}
                          onClick={() => onSelectPage?.(p)}
                          className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-zinc-100 dark:bg-zinc-800 hover:bg-brand-500/15 hover:text-brand-500 transition-colors"
                        >
                          p.{p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {sec.content && (
                  <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {sec.content}
                  </p>
                )}
                {sec.bullet_points?.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {sec.bullet_points.map((bp, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                        <span className="text-brand-500 mt-1">•</span>
                        <span>{bp}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {/* Terminology */}
          {data.important_terminology?.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 space-y-4">
              <h3 className="text-sm font-semibold">Important Terminology</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {data.important_terminology.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5"
                  >
                    <p className="text-xs font-semibold text-brand-600 dark:text-brand-400">{item.term}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">{item.definition}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
