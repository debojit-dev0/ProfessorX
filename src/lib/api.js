/**
 * API client for ProfessorX.
 *
 * Talks to /api/* which, thanks to vite.config.js's dev proxy (local) and
 * netlify.toml's redirect (deployed), always resolves to the same backend
 * logic in netlify/functions/lib/*.js — whether that's running inside the
 * local Express server or a deployed Netlify function.
 */

const EMPTY_ANALYSIS = {
  topic: '',
  search_query: '',
  fun_fact: '',
  confidence: 0,
  image: null
};

/**
 * The one call the live-lecture loop makes: send a rolling transcript
 * chunk, get back the topic, fun fact, and a real Gemini-generated image
 * — all from a single request, which is what keeps this fast.
 */
export async function analyze(transcriptChunk) {
  if (!transcriptChunk || !transcriptChunk.trim()) {
    return { ...EMPTY_ANALYSIS };
  }

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcriptChunk })
    });

    if (!res.ok) {
      throw new Error(`Server returned status ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    console.warn('Failed to call /api/analyze:', err);
    return { ...EMPTY_ANALYSIS, error: err.message || 'network_error' };
  }
}

export async function extract(transcriptChunk) {
  try {
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcriptChunk })
    });
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('Failed to call /api/extract:', err);
    return { topic: '', search_query: '', fun_fact: '', confidence: 0 };
  }
}

export async function generateImage(searchQuery, topic) {
  try {
    const res = await fetch('/api/generate-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ search_query: searchQuery, topic })
    });
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('Failed to call /api/generate-image:', err);
    return { image: null, error: err.message || 'network_error' };
  }
}

export async function summarize(fullTranscript) {
  try {
    const res = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullTranscript })
    });
    if (!res.ok) throw new Error(`Server returned status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('Failed to call /api/summarize:', err);
    return { summary: '', key_points: [], quiz: [] };
  }
}
