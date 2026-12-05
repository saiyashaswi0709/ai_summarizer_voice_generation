import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAppTheme } from '../../context/ThemeContext';

const COUNTS = [5, 10, 15, 20];

export default function FlashcardsTab({ docId, onSelectPage }) {
  const { preferences } = useAppTheme();
  const [count, setCount] = useState(preferences?.default_flashcard_count || 10);
  const [cards, setCards] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [statusMap, setStatusMap] = useState({}); // id -> 'known' | 'revision'
  const [filterMode, setFilterMode] = useState('all'); // all | revision
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadFlashcards = async (selectedCount, force = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getFlashcards(docId, selectedCount, force);
      setCards(res.data?.cards || []);
      setCurrentIdx(0);
      setFlipped(false);
    } catch (err) {
      setError(err.message || 'Failed to generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFlashcards(count, false);
  }, [docId, count]);

  const visibleCards = useMemo(() => {
    if (filterMode === 'revision') {
      const rev = cards.filter((c) => statusMap[c.id] === 'revision');
      return rev.length ? rev : cards;
    }
    return cards;
  }, [cards, filterMode, statusMap]);

  const activeCard = visibleCards[currentIdx] || null;
  const knownCount = cards.filter((c) => statusMap[c.id] === 'known').length;
  const revisionCount = cards.filter((c) => statusMap[c.id] === 'revision').length;

  const shuffleCards = () => {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setCards(copy);
    setCurrentIdx(0);
    setFlipped(false);
  };

  const markCard = (status) => {
    if (!activeCard) return;
    setStatusMap((prev) => ({ ...prev, [activeCard.id]: status }));
    if (currentIdx < visibleCards.length - 1) {
      setFlipped(false);
      setTimeout(() => setCurrentIdx((i) => i + 1), 140);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500">Cards:</span>
          <div className="flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            {COUNTS.map((c) => (
              <button
                key={c}
                onClick={() => setCount(c)}
                disabled={loading}
                className={`px-3 py-1 rounded-lg text-xs font-medium ${
                  count === c ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-zinc-500'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setFilterMode(filterMode === 'all' ? 'revision' : 'all');
              setCurrentIdx(0);
              setFlipped(false);
            }}
            disabled={revisionCount === 0}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors disabled:opacity-40 ${
              filterMode === 'revision'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-zinc-200 dark:border-zinc-800'
            }`}
          >
            Needs Revision ({revisionCount})
          </button>

          <button
            onClick={shuffleCards}
            disabled={cards.length < 2}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>

          <button
            onClick={() => loadFlashcards(count, true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Generating {count} active-recall flashcards...</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center gap-3 text-sm text-red-500">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && activeCard && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Stats bar */}
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>
              Card {currentIdx + 1} of {visibleCards.length}
            </span>
            <div className="flex items-center gap-3">
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Known: {knownCount}</span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">Revision: {revisionCount}</span>
            </div>
          </div>

          {/* 3D Flip Card */}
          <div
            className="perspective-1000 cursor-pointer h-72"
            onClick={() => setFlipped((f) => !f)}
          >
            <motion.div
              className="relative w-full h-full transform-style-3d"
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 flex flex-col justify-between shadow-soft">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 font-medium">
                    {activeCard.topic || 'Concept'}
                  </span>
                  {activeCard.page_reference && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPage?.(activeCard.page_reference);
                      }}
                      className="font-mono hover:text-brand-500"
                    >
                      p.{activeCard.page_reference}
                    </button>
                  )}
                </div>
                <p className="text-lg font-medium text-center leading-relaxed">{activeCard.question}</p>
                <p className="text-[11px] text-center text-zinc-400 flex items-center justify-center gap-1">
                  <RotateCw className="w-3 h-3" /> Click card to flip
                </p>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/5 to-violet-500/5 dark:bg-zinc-900 p-8 flex flex-col justify-between shadow-soft">
                <div className="flex items-center justify-between text-xs text-brand-500 font-medium">
                  <span>Answer</span>
                  <span>{statusMap[activeCard.id] ? `Marked: ${statusMap[activeCard.id]}` : ''}</span>
                </div>
                <p className="text-base text-center leading-relaxed text-zinc-800 dark:text-zinc-100">
                  {activeCard.answer}
                </p>
                <p className="text-[11px] text-center text-zinc-400">Click card to view question</p>
              </div>
            </motion.div>
          </div>

          {/* Navigation + Self-assessment */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setFlipped(false);
                  setCurrentIdx((i) => Math.max(0, i - 1));
                }}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                onClick={() => {
                  setFlipped(false);
                  setCurrentIdx((i) => Math.min(visibleCards.length - 1, i + 1));
                }}
                disabled={currentIdx >= visibleCards.length - 1}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium disabled:opacity-40"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => markCard('revision')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
              >
                Needs Revision
              </button>
              <button
                onClick={() => markCard('known')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Known
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
