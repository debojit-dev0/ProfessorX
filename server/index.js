// Local dev API server.
//
// IMPORTANT: this file has almost no logic of its own on purpose. Every
// route below just calls into netlify/functions/lib/*.js — the exact same
// modules netlify/functions/*.js call in production. That means:
//
//   Editing netlify/functions/lib/extractTopic.js
//     -> changes local `npm run dev` behavior
//     -> changes the deployed Netlify function behavior
//
// ...automatically, with nothing to keep in sync by hand.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { extractTopic } from '../netlify/functions/lib/extractTopic.js';
import { generateImage } from '../netlify/functions/lib/generateImage.js';
import { summarizeTranscript } from '../netlify/functions/lib/summarizeTranscript.js';
import { analyzeChunk } from '../netlify/functions/lib/analyzeChunk.js';

const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Small request logger — handy while debugging latency locally.
app.use((req, _res, next) => {
  req._startedAt = Date.now();
  next();
});

function logDone(req, label) {
  const ms = Date.now() - req._startedAt;
  console.log(`[api] ${req.method} ${req.originalUrl} -> ${label} (${ms}ms)`);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    textModel: process.env.GEMINI_TEXT_MODEL || 'gemini-3.6-flash',
    imageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image'
  });
});

// Combined endpoint the frontend actually calls during a live lecture:
// topic extraction + image generation in a single request.
app.post('/api/analyze', async (req, res) => {
  try {
    const result = await analyzeChunk(req.body?.transcriptChunk || '');
    logDone(req, `topic="${result.topic || '(none)'}"`);
    res.json(result);
  } catch (err) {
    console.error('[api/analyze] error:', err);
    res.status(500).json({ topic: '', search_query: '', fun_fact: '', confidence: 0, image: null });
  }
});

// Standalone endpoints, kept for direct testing / curl / Postman use.
app.post('/api/extract', async (req, res) => {
  try {
    const result = await extractTopic(req.body?.transcriptChunk || '');
    logDone(req, `topic="${result.topic || '(none)'}"`);
    res.json(result);
  } catch (err) {
    console.error('[api/extract] error:', err);
    res.status(500).json({ topic: '', search_query: '', fun_fact: '', confidence: 0 });
  }
});

app.post('/api/generate-image', async (req, res) => {
  try {
    const { search_query, query, topic } = req.body || {};
    const result = await generateImage(search_query || query || '', topic || '');
    logDone(req, result.image ? 'image generated' : `no image (${result.error || result.offline ? 'offline' : 'unknown'})`);
    res.json(result);
  } catch (err) {
    console.error('[api/generate-image] error:', err);
    res.status(500).json({ image: null, error: 'server_error' });
  }
});

app.post('/api/summarize', async (req, res) => {
  try {
    const result = await summarizeTranscript(req.body?.fullTranscript || '');
    logDone(req, `summary length=${(result.summary || '').length}`);
    res.json(result);
  } catch (err) {
    console.error('[api/summarize] error:', err);
    res.status(500).json({ summary: '', key_points: [], quiz: [] });
  }
});

app.listen(PORT, () => {
  const hasKey = !!process.env.GEMINI_API_KEY;
  console.log(`\n  ProfessorX local API server`);
  console.log(`  → http://localhost:${PORT}`);
  console.log(`  → GEMINI_API_KEY: ${hasKey ? 'configured ✅' : 'MISSING ⚠️  (running in offline/demo mode)'}`);
  if (!hasKey) {
    console.log(`  → Add GEMINI_API_KEY to .env to enable real Gemini text + image generation.\n`);
  } else {
    console.log('');
  }
});
