import { CORS_HEADERS } from './lib/cors.js';
import { summarizeTranscript } from './lib/summarizeTranscript.js';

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

  let fullTranscript = '';
  try {
    const body = JSON.parse(event.body || '{}');
    fullTranscript = body.fullTranscript || '';
  } catch (err) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Invalid JSON body' })
    };
  }

  const result = await summarizeTranscript(fullTranscript);

  return {
    statusCode: 200,
    headers: CORS_HEADERS,
    body: JSON.stringify(result)
  };
}
