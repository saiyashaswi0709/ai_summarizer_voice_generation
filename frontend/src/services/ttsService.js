/**
 * Extensible Text-to-Speech Service.
 * Currently backed by Web Speech API (SpeechSynthesis) with a provider adapter
 * so cloud TTS engines (ElevenLabs, OpenAI Audio, Azure) can be plugged in cleanly.
 */

export function splitIntoSentences(text) {
  if (!text) return [];
  const raw = text
    .replace(/\s+/g, ' ')
    .trim()
    .match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g);
  return raw ? raw.map((s) => s.trim()).filter(Boolean) : [text];
}

class BrowserSpeechProvider {
  constructor() {
    this.id = 'browser_speech_synthesis';
    this.sentences = [];
    this.currentIndex = 0;
    this.rate = 1.0;
    this.voiceName = '';
    this.status = 'idle'; // idle | playing | paused
    this.utterance = null;
    this.listeners = new Set();
  }

  isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  getVoices() {
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const state = {
      status: this.status,
      currentIndex: this.currentIndex,
      totalSentences: this.sentences.length,
      progress:
        this.sentences.length > 0
          ? Math.round(((this.currentIndex + (this.status === 'idle' ? 0 : 0.5)) / this.sentences.length) * 100)
          : 0,
      rate: this.rate,
      voiceName: this.voiceName,
    };
    this.listeners.forEach((fn) => fn(state));
  }

  loadText(text) {
    this.stop();
    this.sentences = splitIntoSentences(text);
    this.currentIndex = 0;
    this.emit();
  }

  setRate(rate) {
    this.rate = rate;
    if (this.status === 'playing') {
      const idx = this.currentIndex;
      this.stop(false);
      this.playFrom(idx);
    } else {
      this.emit();
    }
  }

  setVoice(voiceName) {
    this.voiceName = voiceName;
    if (this.status === 'playing') {
      const idx = this.currentIndex;
      this.stop(false);
      this.playFrom(idx);
    } else {
      this.emit();
    }
  }

  playFrom(index = this.currentIndex) {
    if (!this.isSupported() || this.sentences.length === 0) return;
    window.speechSynthesis.cancel();
    this.currentIndex = Math.max(0, Math.min(index, this.sentences.length - 1));
    this.status = 'playing';
    this._speakCurrent();
  }

  _speakCurrent() {
    if (this.currentIndex >= this.sentences.length) {
      this.status = 'idle';
      this.currentIndex = 0;
      this.emit();
      return;
    }

    const sentence = this.sentences[this.currentIndex];
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.rate = this.rate;

    if (this.voiceName) {
      const match = this.getVoices().find((v) => v.name === this.voiceName);
      if (match) utterance.voice = match;
    }

    utterance.onend = () => {
      if (this.status !== 'playing') return;
      this.currentIndex += 1;
      this._speakCurrent();
    };

    utterance.onerror = () => {
      this.status = 'idle';
      this.emit();
    };

    this.utterance = utterance;
    this.emit();
    window.speechSynthesis.speak(utterance);
  }

  pause() {
    if (!this.isSupported() || this.status !== 'playing') return;
    window.speechSynthesis.pause();
    this.status = 'paused';
    this.emit();
  }

  resume() {
    if (!this.isSupported() || this.status !== 'paused') return;
    window.speechSynthesis.resume();
    this.status = 'playing';
    this.emit();
  }

  stop(resetIndex = true) {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
    this.status = 'idle';
    if (resetIndex) this.currentIndex = 0;
    this.emit();
  }
}

export const ttsService = new BrowserSpeechProvider();
