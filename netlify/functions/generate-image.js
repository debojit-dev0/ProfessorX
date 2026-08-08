import { CORS_HEADERS } from './lib/cors.js';
import { generateImage } from './lib/generateImage.js';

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

  let searchQuery = '';
  let topic = '';
  try {
    const body = JSON.parse(event.body || '{}');
    searchQuery = body.search_query || body.query || '';
    topic = body.topic || '';
  } catch (err) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Invalid JSON body' })
    };
  }

  const result = await generateImage(searchQuery, topic);

  return {
    statusCode: 200,
    headers: CORS_HEADERS,
    body: JSON.stringify(result)
  };
}
