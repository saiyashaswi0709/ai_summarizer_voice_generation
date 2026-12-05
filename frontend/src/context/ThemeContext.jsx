import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    return localStorage.getItem('foliomind_theme') || 'dark';
  });
  const [preferences, setPreferences] = useState({
    theme: 'dark',
    default_summary_style: 'detailed',
    default_flashcard_count: 10,
    default_quiz_count: 8,
    tts_rate: 1.0,
    tts_voice: '',
    tts_provider: 'browser_speech_synthesis',
  });
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode) => {
      if (mode === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', prefersDark);
      } else {
        root.classList.toggle('dark', mode === 'dark');
      }
    };
    apply(theme);
    localStorage.setItem('foliomind_theme', theme);
  }, [theme]);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => {});
    api
      .getSettings()
      .then((prefs) => {
        if (prefs) {
          setPreferences(prefs);
          if (prefs.theme) setThemeState(prefs.theme);
        }
      })
      .catch(() => {});
  }, []);

  const setTheme = (nextTheme) => {
    setThemeState(nextTheme);
    setPreferences((prev) => {
      const updated = { ...prev, theme: nextTheme };
      api.updateSettings(updated).catch(() => {});
      return updated;
    });
  };

  const savePreferences = async (nextPrefs) => {
    const saved = await api.updateSettings(nextPrefs);
    setPreferences(saved);
    if (saved.theme) setThemeState(saved.theme);
    return saved;
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, preferences, savePreferences, health }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
