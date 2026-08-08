// Real-photo fallback used when Gemini image generation is unavailable
// (no API key) or fails (quota errors like HTTP 429, transient outages,
// safety blocks, etc).
//
// Tries, in order:
//   1. Unsplash  — only if UNSPLASH_ACCESS_KEY is set (best quality)
//   2. Pexels    — only if PEXELS_API_KEY is set
//   3. Openverse — no key required, always available as a last resort
//
// Returns a plain array of image URLs (possibly empty). Callers decide
// what to do with zero results.

const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY;
const PEXELS_KEY = process.env.PEXELS_API_KEY;

export async function fetchStockImages(query, limit = 5) {
  const q = (query || '').trim();
  if (!q) return [];

  const providers = [fetchFromUnsplash, fetchFromPexels, fetchFromOpenverse];

  for (const provider of providers) {
    try {
      const images = await provider(q, limit);
      if (images && images.length) return images;
    } catch (err) {
      console.error(`[stockImage] ${provider.name} failed:`, err?.message || err);
    }
  }

  return [];
}

async function fetchFromUnsplash(query, limit) {
  if (!UNSPLASH_KEY) return [];
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${limit}&orientation=landscape&content_filter=high`;
  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` }
  });
  if (!res.ok) throw new Error(`Unsplash HTTP ${res.status}`);
  const data = await res.json();
  return (data.results || [])
    .map((r) => r.urls?.regular || r.urls?.small)
    .filter(Boolean);
}

async function fetchFromPexels(query, limit) {
  if (!PEXELS_KEY) return [];
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${limit}&orientation=landscape`;
  const res = await fetch(url, { headers: { Authorization: PEXELS_KEY } });
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const data = await res.json();
  return (data.photos || [])
    .map((p) => p.src?.large || p.src?.medium)
    .filter(Boolean);
}

// Openverse aggregates openly-licensed images (Flickr, Wikimedia, museums,
// etc) and needs no API key at all, so this is what makes the fallback
// work out of the box with zero extra config.
async function fetchFromOpenverse(query, limit) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${limit}&mature=false`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'ProfessorX-Educational-App/1.0 (classroom visuals)' }
  });
  if (!res.ok) throw new Error(`Openverse HTTP ${res.status}`);
  const data = await res.json();
  return (data.results || [])
    .map((r) => r.thumbnail || r.url)
    .filter(Boolean);
}
