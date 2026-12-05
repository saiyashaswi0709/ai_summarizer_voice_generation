const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';;

async function handleResponse(res) {
  if (res.status === 204) return null;
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const detail = typeof data === 'object' && data?.detail ? data.detail : `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return data;
}

export const api = {
  getHealth: () => fetch(`${API_BASE}/health`).then(handleResponse),
  getSettings: () => fetch(`${API_BASE}/settings`).then(handleResponse),
  updateSettings: (payload) =>
    fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(handleResponse),

  // Documents
  listDocuments: (search = '') =>
    fetch(`${API_BASE}/documents${search ? `?search=${encodeURIComponent(search)}` : ''}`).then(handleResponse),
  getDocument: (docId) => fetch(`${API_BASE}/documents/${docId}`).then(handleResponse),
  deleteDocument: (docId) =>
    fetch(`${API_BASE}/documents/${docId}`, { method: 'DELETE' }).then(handleResponse),

  uploadFileWithProgress: (file, onProgress) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/documents/upload`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.detail || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('Network error during upload.'));
      const formData = new FormData();
      formData.append('file', file);
      xhr.send(formData);
    }),

  uploadUrl: (url, title) =>
    fetch(`${API_BASE}/documents/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, title: title || null }),
    }).then(handleResponse),

  uploadText: (title, text) =>
    fetch(`${API_BASE}/documents/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, text }),
    }).then(handleResponse),

  // AI Workspace
  summarize: (docId, style = 'detailed', forceRegenerate = false) =>
    fetch(`${API_BASE}/documents/${docId}/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ style, force_regenerate: forceRegenerate }),
    }).then(handleResponse),

  getFlashcards: (docId, count = 10, forceRegenerate = false) =>
    fetch(`${API_BASE}/documents/${docId}/flashcards`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count, force_regenerate: forceRegenerate }),
    }).then(handleResponse),

  getMindMap: (docId, forceRegenerate = false) =>
    fetch(`${API_BASE}/documents/${docId}/mindmap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force_regenerate: forceRegenerate }),
    }).then(handleResponse),

  getQuiz: (docId, numQuestions = 8, difficulty = 'mixed', forceRegenerate = false) =>
    fetch(`${API_BASE}/documents/${docId}/quiz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ num_questions: numQuestions, difficulty, force_regenerate: forceRegenerate }),
    }).then(handleResponse),

  getExtractions: (docId, forceRegenerate = false) =>
    fetch(`${API_BASE}/documents/${docId}/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force_regenerate: forceRegenerate }),
    }).then(handleResponse),

  // Chat (RAG)
  getChatHistory: (docId) => fetch(`${API_BASE}/documents/${docId}/chat`).then(handleResponse),
  sendChatMessage: (docId, question, { pageFocus = null, mode = 'qa' } = {}) =>
    fetch(`${API_BASE}/documents/${docId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, page_focus: pageFocus, mode }),
    }).then(handleResponse),
  clearChatHistory: (docId) =>
    fetch(`${API_BASE}/documents/${docId}/chat`, { method: 'DELETE' }).then(handleResponse),

  // Comparison
  compareDocuments: (docAId, docBId) =>
    fetch(`${API_BASE}/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doc_a_id: docAId, doc_b_id: docBId }),
    }).then(handleResponse),
  getComparisonHistory: () => fetch(`${API_BASE}/compare/history`).then(handleResponse),

  // Exports
  createPdfExport: (documentId, sections) =>
    fetch(`${API_BASE}/exports/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document_id: documentId, sections }),
    }).then(handleResponse),
  getExportHistory: () => fetch(`${API_BASE}/exports/history`).then(handleResponse),
  getExportDownloadUrl: (exportId) => `${API_BASE}/exports/${exportId}/download`,
  deleteExport: (exportId) =>
    fetch(`${API_BASE}/exports/${exportId}`, { method: 'DELETE' }).then(handleResponse),
};
