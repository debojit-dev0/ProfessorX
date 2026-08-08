import { GoogleGenAI } from '@google/genai';

// One client instance is reused across invocations (Netlify keeps warm
// functions alive between calls, and the local Express server is a single
// long-running process, so this is a real speed win in both places).
let _client = null;

/**
 * Returns a ready-to-use GoogleGenAI client, or null when no API key is
 * configured (callers use this to fall back to offline/demo behavior).
 */
export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!_client) {
    _client = new GoogleGenAI({ apiKey });
  }
  return _client;
}

// Text model used for topic extraction + summarization.
export const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || 'gemini-3.6-flash';

// Image model used for on-the-fly educational visuals.
// gemini-2.5-flash-image ("Nano Banana") is the stable, widely-available
// image generation model on @google/genai's models.generateContent surface.
export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
