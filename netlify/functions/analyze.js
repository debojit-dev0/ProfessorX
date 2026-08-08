// Thin Netlify wrapper. ALL real logic lives in ./lib — that's the single
// source of truth shared with the local Express server (server/index.js),
// so editing lib/*.js updates local dev AND the deployed function together.
import { CORS_HEADERS } from './lib/cors.js';
import { analyzeChunk } from './lib/analyzeChunk.js';

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: CORS_HEADERS, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  let transcriptChunk = '';
  try {
    const body = JSON.parse(event.body || '{}');
    transcriptChunk = body.transcriptChunk || '';
  } catch (err) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Invalid JSON body' })
    };
  }

  const result = await analyzeChunk(transcriptChunk);

  return {
    statusCode: 200,
    headers: CORS_HEADERS,
    body: JSON.stringify(result)
  };
}
