// Real-photo fallback used when Gemini image generation is unavailable
// (no API key) or fails (quota errors like HTTP 429, transient outages,
// safety blocks, etc).
//
// Which provider is used is driven entirely by which API key you set in
// .env — nothing is hardcoded:
//
//   - Only UNSPLASH_ACCESS_KEY set  -> Unsplash only
//   - Only PEXELS_API_KEY set       -> Pexels only
//   - Both set                      -> Unsplash tried first, then Pexels
//   - Neither set                   -> Openverse (needs no key at all),
//                                       so the app still works out of the box
//
// If your configured provider(s) fail at request time (rate limited, down,
// etc), Openverse is used as a last-resort safety net so the UI never just
// shows a dead error — but it is never used in place of a key you added on
// purpose, only as a final backstop.
//
// Returns a plain array of image URLs (possibly empty). Callers decide
// what to do with zero results.

const UNSPLASH_KEY = process.env.UNSPLASH_ACCESS_KEY;
const PEXELS_KEY = process.env.PEXELS_API_KEY;

export async function fetchStockImages(query, limit = 5) {
  const q = (query || '').trim();
  if (!q) return [];

  // Build the provider list from whichever keys are actually configured —
  // this is the "only the API you added a key for gets used" behavior.
  const configuredProviders = [];
  if (UNSPLASH_KEY) configuredProviders.push(fetchFromUnsplash);
  if (PEXELS_KEY) configuredProviders.push(fetchFromPexels);

  // Nothing configured at all -> Openverse is the whole chain, since it's
  // the only provider that works with zero setup.
  const providers = configuredProviders.length
    ? configuredProviders
    : [fetchFromOpenverse];

  for (const provider of providers) {
    try {
      const images = await provider(q, limit);
      if (images && images.length) {
        console.log(`[stockImage] serving ${images.length} image(s) from ${provider.name}`);
        return images;
      }
    } catch (err) {
      console.error(`[stockImage] ${provider.name} failed:`, err?.message || err);
    }
  }

  // Safety net: if a provider you configured is having trouble right now,
  // don't leave the card empty — quietly try the always-available option.
  if (configuredProviders.length) {
    try {
      const images = await fetchFromOpenverse(q, limit);
      if (images.length) {
        console.log(`[stockImage] configured provider(s) unavailable, used Openverse as backstop`);
        return images;
      }
    } catch (err) {
      console.error('[stockImage] Openverse backstop also failed:', err?.message || err);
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
