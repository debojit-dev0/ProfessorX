// Single source of truth for CORS headers.
// Imported by every Netlify function AND by server/index.js so local dev
// and production always send identical headers.
export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json'
};
