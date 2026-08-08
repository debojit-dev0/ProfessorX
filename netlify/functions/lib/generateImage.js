import { getGeminiClient, IMAGE_MODEL } from './geminiClient.js';
import { fetchStockImages } from './stockImage.js';

// Netlify Functions on the free/standard tier have a hard ~10s execution
// limit, and this call runs *after* extractTopic() already used some of
// that budget (see analyzeChunk.js). If the Gemini image call hangs
// instead of failing fast, it can eat the whole remaining budget and the
// function gets killed before the stock-photo fallback ever runs — which
// looks exactly like "image never shows up" with no error at all. Capping
// it here guarantees there's always time left for the fallback.
const GEMINI_IMAGE_TIMEOUT_MS = 6000;

// Set SKIP_GEMINI_IMAGE=true in your environment to go straight to the
// stock-photo fallback and skip the Gemini image attempt entirely — useful
// once you know your Gemini image quota is exhausted, since it removes an
// otherwise-guaranteed failed call (and its latency) from every request.
const SKIP_GEMINI_IMAGE = process.env.SKIP_GEMINI_IMAGE === 'true';

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms))
  ]);
}

/**
 * Generates an educational image for the given topic + prompt.
 *
 * Tries Gemini's native image model ("Nano Banana" / gemini-2.5-flash-image)
 * first for a purpose-made illustration. If that's unavailable (no API key)
 * or fails for any reason (quota/429, transient error, safety block, no
 * image returned, or timeout), it falls back to a real photo pulled live
 * from a stock image provider (Unsplash/Pexels if configured, otherwise
 * Openverse, which needs no API key) so the card never just shows an error.
 *
 * Returns:
 *   { image, images?, source, mimeType?, offline?, error? }
 *   - image:  the URL/data-URI to show right now
 *   - images: (stock only) a short list of candidate photos the UI can
 *             rotate through every few seconds for a "live" feel
 *   - source: 'gemini' | 'stock' | undefined (undefined only when both fail)
 *
 * Used by both netlify/functions/analyze.js (and generate-image.js) and
 * server/index.js. Edit here once, both environments pick it up.
 */
export async function generateImage(searchQuery, topic) {
  const subject = (searchQuery || topic || '').trim();
  if (!subject) {
    return { image: null, error: 'empty_prompt' };
  }

  const ai = getGeminiClient();

  if (ai && !SKIP_GEMINI_IMAGE) {
    const prompt = `Create a clean, accurate, richly-detailed educational illustration for a live classroom, on the exact topic: "${subject}".
Style: modern textbook / infographic style, clear labels only where essential, no watermark, no borders, no surrounding UI, safe-for-all-ages, visually engaging for students.`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: IMAGE_MODEL,
          contents: prompt,
          config: {
            responseModalities: ['TEXT', 'IMAGE']
          }
        }),
        GEMINI_IMAGE_TIMEOUT_MS
      );

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((p) => p.inlineData && p.inlineData.data);

      if (imagePart) {
        const mimeType = imagePart.inlineData.mimeType || 'image/png';
        return {
          image: `data:${mimeType};base64,${imagePart.inlineData.data}`,
          mimeType,
          source: 'gemini'
        };
      }

      console.warn('[generateImage] Gemini returned no image part, falling back to stock photo search');
    } catch (err) {
      // Includes quota/429 errors and our own timeout — don't surface these
      // as a dead end, fall through to the stock-photo fallback below.
      console.error('[generateImage] Gemini image call failed:', err?.message || err);
    }
  }

  // Fallback: real, live-fetched photos from Unsplash / Pexels / Openverse.
  try {
    const stockImages = await fetchStockImages(subject, 5);
    if (stockImages.length) {
      return {
        image: stockImages[0],
        images: stockImages,
        source: 'stock',
        offline: !ai
      };
    }
    console.warn(`[generateImage] Stock fallback returned zero images for "${subject}"`);
  } catch (err) {
    console.error('[generateImage] Stock image fallback failed:', err?.message || err);
  }

  return {
    image: null,
    offline: !ai,
    error: ai ? 'image_generation_failed' : 'no_stock_results'
  };
}
