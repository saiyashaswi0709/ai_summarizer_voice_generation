import React, { useEffect, useState } from 'react';
import { AlertCircle, Award, CheckCircle2, Loader2, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useAppTheme } from '../../context/ThemeContext';

export default function QuizTab({ docId, onSelectPage }) {
  const { preferences } = useAppTheme();
  const [numQuestions, setNumQuestions] = useState(preferences?.default_quiz_count || 8);
  const [difficulty, setDifficulty] = useState('mixed');
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({}); // q.id -> optionIndex
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadQuiz = async (count, diff, force = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getQuiz(docId, count, diff, force);
      setQuiz(res.data);
      setAnswers({});
      setSubmitted(false);
    } catch (err) {
      setError(err.message || 'Failed to generate quiz.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuiz(numQuestions, difficulty, false);
  }, [docId, numQuestions, difficulty]);

  const questions = quiz?.questions || [];
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.correct_index).length;
  const scorePct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;

  const retryQuiz = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={numQuestions}
            onChange={(e) => setNumQuestions(Number(e.target.value))}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium"
          >
            {[5, 8, 10, 15].map((n) => (
              <option key={n} value={n}>
                {n} Questions
              </option>
            ))}
          </select>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium capitalize"
          >
            {['mixed', 'easy', 'medium', 'hard'].map((d) => (
              <option key={d} value={d}>
                Difficulty: {d}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => loadQuiz(numQuestions, difficulty, true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          New Quiz
        </button>
      </div>

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Building {numQuestions}-question assessment...</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center gap-3 text-sm text-red-500">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && submitted && (
        <div className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-violet-500/5 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Performance Report: {scorePct}%</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                You answered {correctCount} out of {questions.length} questions correctly.
              </p>
            </div>
          </div>

          <button
            onClick={retryQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry Quiz
          </button>
        </div>
      )}

      {!loading && questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, qIdx) => {
            const selected = answers[q.id];
            const isCorrect = selected === q.correct_index;

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    {q.topic && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                        {q.topic}
                      </span>
                    )}
                    {q.page_reference && (
                      <button
                        type="button"
                        onClick={() => onSelectPage?.(q.page_reference)}
                        className="text-[11px] font-mono text-brand-500 hover:underline"
                      >
                        p.{q.page_reference}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selected === optIdx;
                    const isRightOpt = q.correct_index === optIdx;

                    let cardCls =
                      'border-zinc-200 dark:border-zinc-800 hover:border-brand-500/40 bg-zinc-50/50 dark:bg-zinc-950/40';
                    if (submitted) {
                      if (isRightOpt) {
                        cardCls = 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                      } else if (isPicked && !isRightOpt) {
                        cardCls = 'border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300';
                      }
                    } else if (isPicked) {
                      cardCls = 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-300';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${cardCls}`}
                      >
                        <span>
                          <strong className="mr-1.5">{['A', 'B', 'C', 'D'][optIdx]}.</strong>
                          {opt}
                        </span>
                        {submitted && isRightOpt && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                        {submitted && isPicked && !isRightOpt && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div
                    className={`rounded-xl p-3 text-xs leading-relaxed ${
                      isCorrect
                        ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-zinc-500">
                Answered {answeredCount} of {questions.length}
              </span>
              <button
                onClick={() => setSubmitted(true)}
                disabled={answeredCount === 0}
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                Submit & View Score
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
