import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { splitIntoSentences, ttsService } from '../../services/ttsService';
import { useAppTheme } from '../../context/ThemeContext';

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

export default function AudioPlayer({ text, title = 'Audio Summary' }) {
  const { preferences } = useAppTheme();
  const [voices, setVoices] = useState([]);
  const [state, setState] = useState({
    status: 'idle',
    currentIndex: 0,
    totalSentences: 0,
    progress: 0,
    rate: preferences?.tts_rate || 1.0,
    voiceName: preferences?.tts_voice || '',
  });
  const [showTranscript, setShowTranscript] = useState(false);
  const sentences = splitIntoSentences(text);

  useEffect(() => {
    ttsService.setRate(preferences?.tts_rate || 1.0);
    if (preferences?.tts_voice) ttsService.setVoice(preferences.tts_voice);
  }, [preferences?.tts_rate, preferences?.tts_voice]);

  useEffect(() => {
    ttsService.loadText(text || '');
    return () => {
      ttsService.stop();
    };
  }, [text]);

  useEffect(() => {
    const unsub = ttsService.subscribe(setState);
    const loadVoices = () => {
      const list = ttsService.getVoices();
      if (list.length) setVoices(list);
    };
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      unsub();
    };
  }, []);

  if (!ttsService.isSupported()) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs text-zinc-500">
        Text-to-speech is not supported in this browser environment.
      </div>
    );
  }

  const handlePrimaryToggle = () => {
    if (state.status === 'playing') {
      ttsService.pause();
    } else if (state.status === 'paused') {
      ttsService.resume();
    } else {
      ttsService.playFrom(state.currentIndex);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrimaryToggle}
            disabled={!text}
            className="w-10 h-10 rounded-xl bg-brand-600 hover:bg-brand-500 text-white flex items-center justify-center transition-colors disabled:opacity-50"
            title={state.status === 'playing' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Play'}
          >
            {state.status === 'playing' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-brand-500" />
              <span className="text-xs font-semibold">{title}</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 capitalize">
                {state.status}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Sentence {Math.min(state.currentIndex + 1, Math.max(1, sentences.length))} of {sentences.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Playback speed"
            value={state.rate}
            onChange={(e) => ttsService.setRate(parseFloat(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-medium"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>

          {voices.length > 0 && (
            <select
              aria-label="Voice selection"
              value={state.voiceName}
              onChange={(e) => ttsService.setVoice(e.target.value)}
              className="max-w-[170px] px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
            >
              <option value="">Default System Voice</option>
              {voices.slice(0, 25).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => ttsService.stop(true)}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
            title="Reset audio"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showTranscript
                ? 'border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {showTranscript ? 'Hide Live Script' : 'Live Highlighting'}
          </button>
        </div>
      </div>

      {/* Progress Bar (click to jump sentence) */}
      <div
        className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 cursor-pointer overflow-hidden"
        onClick={(e) => {
          if (!sentences.length) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const targetIdx = Math.floor(ratio * sentences.length);
          ttsService.playFrom(targetIdx);
        }}
        title="Click to jump in audio"
      >
        <div
          className="h-full bg-gradient-to-r from-brand-500 to-violet-500 transition-all duration-200"
          style={{ width: `${state.progress}%` }}
        />
      </div>

      {showTranscript && sentences.length > 0 && (
        <div className="max-h-44 overflow-y-auto rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 p-3 text-xs leading-relaxed space-x-1">
          {sentences.map((s, idx) => {
            const active = state.status !== 'idle' && idx === state.currentIndex;
            return (
              <span
                key={idx}
                onClick={() => ttsService.playFrom(idx)}
                className={`cursor-pointer rounded px-1 py-0.5 transition-colors inline ${
                  active
                    ? 'bg-brand-500/20 text-brand-700 dark:text-brand-300 font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {s}{' '}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
