import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Database, Save, Volume2 } from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import { ttsService } from '../services/ttsService';

export default function SettingsPage() {
  const { preferences, savePreferences, health } = useAppTheme();
  const [form, setForm] = useState(preferences);
  const [voices, setVoices] = useState([]);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setForm(preferences);
  }, [preferences]);

  useEffect(() => {
    const loadVoices = () => setVoices(ttsService.getVoices());
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    await savePreferences(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 sm:p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Configure workspace defaults, audio narration preferences, and inspect backend service health.
        </p>
      </div>

      {/* System Status */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-2">
              <Cpu className="w-4 h-4 text-brand-500" /> AI Provider
            </span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                health?.ai?.configured
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-amber-500/10 text-amber-500'
              }`}
            >
              {health?.ai?.configured ? 'API Key Configured' : 'API Key Missing'}
            </span>
          </div>
          <p className="text-xs text-zinc-500 font-mono">{health?.ai?.model || 'nvidia/nemotron-3-ultra-550b-a55b:free'}</p>
          <p className="text-[11px] text-zinc-400">
            API keys are stored exclusively in backend environment variables and never exposed to the browser.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-500" /> Storage &amp; OCR
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500">
              {health?.database?.connected ? 'Connected' : 'Checking'}
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            Database Engine: <span className="font-mono uppercase">{health?.database?.engine || 'sqlite'}</span>
          </p>
          <p className="text-[11px] text-zinc-400">
            PDF Engine: ReportLab • OCR Binary:{' '}
            {health?.capabilities?.ocr_tesseract_available ? 'Tesseract Ready' : 'Not Installed (PDF text mode)'}
          </p>
        </div>
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">Appearance Theme</label>
            <select
              value={form.theme}
              onChange={(e) => setForm({ ...form, theme: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
              <option value="system">Match System</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">Default Summary Style</label>
            <select
              value={form.default_summary_style}
              onChange={(e) => setForm({ ...form, default_summary_style: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              <option value="quick">Quick Summary</option>
              <option value="detailed">Detailed Summary</option>
              <option value="comprehensive">Comprehensive Summary</option>
              <option value="chapter_wise">Chapter-wise Summary</option>
              <option value="bullet_point">Bullet-point Summary</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">Default Flashcard Count</label>
            <select
              value={form.default_flashcard_count}
              onChange={(e) => setForm({ ...form, default_flashcard_count: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              {[5, 10, 15, 20].map((c) => (
                <option key={c} value={c}>
                  {c} Flashcards
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1.5">Default Quiz Questions</label>
            <select
              value={form.default_quiz_count}
              onChange={(e) => setForm({ ...form, default_quiz_count: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
            >
              {[5, 8, 10, 15].map((c) => (
                <option key={c} value={c}>
                  {c} Questions
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-brand-500" /> Text-to-Speech Configuration
          </h3>
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                Default Playback Speed ({form.tts_rate}x)
              </label>
              <input
                type="range"
                min="0.75"
                max="2.0"
                step="0.25"
                value={form.tts_rate}
                onChange={(e) => setForm({ ...form, tts_rate: parseFloat(e.target.value) })}
                className="w-full accent-brand-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1.5">Preferred Voice</label>
              <select
                value={form.tts_voice}
                onChange={(e) => setForm({ ...form, tts_voice: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm"
              >
                <option value="">System Default</option>
                {voices.slice(0, 30).map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div>
            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-500 font-medium">
                <CheckCircle2 className="w-4 h-4" /> Preferences saved
              </span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold"
          >
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
