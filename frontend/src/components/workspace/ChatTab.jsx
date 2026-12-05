import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Loader2, MessageSquare, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../../services/api';

export default function ChatTab({ docId, pageCount, onSelectPage }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('qa'); // qa | explain
  const [pageFocus, setPageFocus] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    setInitialLoading(true);
    api
      .getChatHistory(docId)
      .then(setMessages)
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }, [docId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (questionText) => {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;

    setError('');
    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: q,
      citations: [],
      grounded: true,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    if (questionText === undefined) setInput('');
    setLoading(true);

    try {
      const reply = await api.sendChatMessage(docId, q, {
        pageFocus: pageFocus ? Number(pageFocus) : null,
        mode,
      });
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setError(err.message || 'Failed to get response.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    await api.clearChatHistory(docId);
    setMessages([]);
  };

  return (
    <div className="flex flex-col h-[680px] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/70 dark:bg-zinc-950/50">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-brand-500" />
          <span className="text-sm font-semibold">Document RAG Chat</span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
            Source-grounded
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg p-0.5 bg-zinc-200/70 dark:bg-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setMode('qa')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                mode === 'qa' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-zinc-500'
              }`}
            >
              Ask Q&A
            </button>
            <button
              type="button"
              onClick={() => setMode('explain')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                mode === 'explain' ? 'bg-white dark:bg-zinc-900 shadow-sm' : 'text-zinc-500'
              }`}
            >
              Explain Deeply
            </button>
          </div>

          <select
            aria-label="Focus page"
            value={pageFocus}
            onChange={(e) => setPageFocus(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
          >
            <option value="">All Pages</option>
            {Array.from({ length: pageCount || 1 }, (_, i) => i + 1).map((p) => (
              <option key={p} value={p}>
                Focus Page {p}
              </option>
            ))}
          </select>

          {messages.length > 0 && (
            <button
              onClick={handleClear}
              title="Clear chat"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {initialLoading && (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />
          </div>
        )}

        {!initialLoading && messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Ask anything about this document</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Relevant sections are retrieved via RAG and cited with exact page numbers. If a fact isn&apos;t in the document, the assistant will say so.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                'What are the core conclusions of this document?',
                'Explain the most complex concept in simple terms.',
                'What evidence or metrics are cited?',
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="text-xs px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-brand-500/40 hover:bg-brand-500/5 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2.5 ${
                msg.role === 'user'
                  ? 'bg-brand-600 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
              }`}
            >
              {msg.role === 'assistant' && msg.grounded === false && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Not found in document</span>
                </div>
              )}

              <p className="leading-relaxed whitespace-pre-line">{msg.content}</p>

              {msg.citations?.length > 0 && (
                <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 space-y-1.5">
                  <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Source References
                  </p>
                  <div className="grid gap-1.5">
                    {msg.citations.map((cit, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSelectPage?.(cit.page_number)}
                        className="text-left p-2 rounded-lg bg-white/80 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 hover:border-brand-500/50 transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] font-medium text-brand-600 dark:text-brand-400">
                          <span>Page {cit.page_number}</span>
                          <span className="text-zinc-400 truncate max-w-[200px]">{cit.section_title}</span>
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                          &ldquo;{cit.excerpt}&rdquo;
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {msg.follow_up_questions?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {msg.follow_up_questions.map((fq, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(fq)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-brand-500/50 text-left"
                    >
                      {fq}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-500" />
              <span>Retrieving document chunks & generating grounded response...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            mode === 'explain'
              ? 'Paste a paragraph or ask to explain a complex concept...'
              : 'Ask a question grounded in your document...'
          }
          className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
