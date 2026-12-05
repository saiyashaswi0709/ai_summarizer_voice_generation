import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  FlaskConical,
  Loader2,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Users,
} from 'lucide-react';
import { api } from '../../services/api';

export default function ExtractionTab({ docId, onSelectPage }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadExtractions = async (force = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getExtractions(docId, force);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to extract structured information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExtractions(false);
  }, [docId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Structured Information Extraction</h3>
          <p className="text-xs text-zinc-500">
            Definitions, entities, dates, statistics, formulas, pros/cons, and action items.
          </p>
        </div>
        <button
          onClick={() => loadExtractions(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Re-extract
        </button>
      </div>

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Extracting key intelligence across document...</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center gap-3 text-sm text-red-500">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && data && (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Definitions */}
          <div className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-brand-500" /> Important Definitions ({data.definitions?.length || 0})
            </h4>
            {data.definitions?.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {data.definitions.map((d, i) => (
                  <div key={i} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">{d.term}</span>
                      {d.page_reference && (
                        <button
                          onClick={() => onSelectPage?.(d.page_reference)}
                          className="text-[11px] font-mono text-zinc-400 hover:text-brand-500"
                        >
                          p.{d.page_reference}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{d.definition}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">No explicit definitions detected.</p>
            )}
          </div>

          {/* Key Terminology */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Key Terminology</h4>
            {data.key_terminology?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {data.key_terminology.map((t, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-lg text-xs bg-brand-500/10 text-brand-700 dark:text-brand-300 border border-brand-500/20"
                  >
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">None extracted.</p>
            )}
          </div>

          {/* Names & Organizations */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-brand-500" /> Names & Organizations
            </h4>
            {data.names_and_organizations?.length ? (
              <div className="space-y-2">
                {data.names_and_organizations.map((e, i) => (
                  <div key={i} className="text-xs flex items-start justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800/70 pb-2 last:border-0 last:pb-0">
                    <div>
                      <span className="font-semibold">{e.name}</span>
                      {e.context && <p className="text-zinc-500 dark:text-zinc-400">{e.context}</p>}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 shrink-0">
                      {e.type}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">No names or organizations detected.</p>
            )}
          </div>

          {/* Dates & Deadlines */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-brand-500" /> Dates & Deadlines
            </h4>
            {data.dates_and_deadlines?.length ? (
              <ul className="space-y-2">
                {data.dates_and_deadlines.map((d, i) => (
                  <li key={i} className="text-xs flex items-start gap-2">
                    <span className="font-mono text-brand-600 dark:text-brand-400 shrink-0">{d.date_or_deadline}</span>
                    <span className="text-zinc-600 dark:text-zinc-300">— {d.event}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-400">No dates or deadlines found.</p>
            )}
          </div>

          {/* Important Statistics */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-brand-500" /> Important Statistics
            </h4>
            {data.important_statistics?.length ? (
              <div className="space-y-2">
                {data.important_statistics.map((s, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{s.metric}</span>
                      <span className="font-mono font-semibold text-brand-500">{s.value}</span>
                    </div>
                    {s.context && <p className="text-zinc-500 mt-0.5">{s.context}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">No statistics detected.</p>
            )}
          </div>

          {/* Formulas */}
          {data.formulas?.length > 0 && (
            <div className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
                <FlaskConical className="w-3.5 h-3.5 text-brand-500" /> Formulas & Equations
              </h4>
              <div className="grid sm:grid-cols-2 gap-3">
                {data.formulas.map((f, i) => (
                  <div key={i} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                    <p className="text-xs font-semibold">{f.name}</p>
                    <p className="font-mono text-xs text-brand-500 my-1">{f.expression}</p>
                    {f.explanation && <p className="text-xs text-zinc-500">{f.explanation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Advantages & Disadvantages */}
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <ThumbsUp className="w-3.5 h-3.5" /> Advantages
            </h4>
            {data.advantages?.length ? (
              <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                {data.advantages.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-400">None listed.</p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-2">
              <ThumbsDown className="w-3.5 h-3.5" /> Disadvantages & Risks
            </h4>
            {data.disadvantages?.length ? (
              <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                {data.disadvantages.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-400">None listed.</p>
            )}
          </div>

          {/* Action Items */}
          <div className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
              <CheckSquare className="w-3.5 h-3.5 text-brand-500" /> Action Items
            </h4>
            {data.action_items?.length ? (
              <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
                {data.action_items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded border border-brand-500/40 text-brand-500 flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-400">No explicit action items detected.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
