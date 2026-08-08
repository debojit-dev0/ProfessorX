import { getGeminiClient, TEXT_MODEL } from './geminiClient.js';

const EMPTY_RESULT = { topic: '', search_query: '', fun_fact: '', confidence: 0 };

function offlineFallback(transcriptChunk) {
  const chunkLower = (transcriptChunk || '').toLowerCase();

  if (chunkLower.includes('photosynthesis') || chunkLower.includes('plant') || chunkLower.includes('light')) {
    return {
      topic: 'Photosynthesis',
      search_query: 'photosynthesis plant process diagram',
      fun_fact: 'Plants look green because chlorophyll absorbs red and blue light but reflects green light!',
      confidence: 0.95
    };
  }
  if (chunkLower.includes('black hole') || chunkLower.includes('space') || chunkLower.includes('gravity')) {
    return {
      topic: 'Black Holes',
      search_query: 'black hole space universe physics',
      fun_fact: 'At the center of a black hole, gravity is so strong that even light cannot escape!',
      confidence: 0.9
    };
  }
  if (chunkLower.includes('pythagoras') || chunkLower.includes('triangle') || chunkLower.includes('math')) {
    return {
      topic: 'Pythagorean Theorem',
      search_query: 'pythagorean theorem triangle formula',
      fun_fact: 'The Pythagorean theorem was known to Babylonians and Indians hundreds of years before Pythagoras lived!',
      confidence: 0.88
    };
  }
  if (transcriptChunk.trim().split(/\s+/).length > 3) {
    return {
      topic: 'General Science',
      search_query: 'science experiment classroom',
      fun_fact: 'The word "science" comes from the Latin word "scientia," which means knowledge.',
      confidence: 0.7
    };
  }
  return { ...EMPTY_RESULT };
}

/**
 * Analyze a rolling chunk of a live lecture transcript and pull out the
 * single topic currently being discussed, a short image-search-style
 * prompt for it, and a bite-sized fun fact.
 *
 * Used by both the Netlify function (extract.js) and the local Express
 * server (server/index.js) — this is the ONE place the logic lives, so
 * editing it here updates both automatically.
 */
export async function extractTopic(transcriptChunk) {
  const chunk = (transcriptChunk || '').trim();
  if (!chunk) return { ...EMPTY_RESULT };

  const ai = getGeminiClient();
  if (!ai) {
    return { ...offlineFallback(chunk), offline: true };
  }

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: `Transcript chunk to analyze:\n"${chunk}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            search_query: { type: 'string' },
            fun_fact: { type: 'string' },
            confidence: { type: 'number' }
          },
          required: ['topic', 'search_query', 'fun_fact', 'confidence']
        },
        systemInstruction: `You are analyzing a live, rolling chunk of a teacher's spoken lecture transcript. Identify the single main topic being discussed right now in this chunk.
Return a short 2-6 word search_query/prompt suitable for generating an educational illustration for this exact topic — not a generic or overly broad term.
Return one short, accurate 'fun_fact' (under 25 words) directly related to this specific topic. Do not invent facts not reasonably true — if unsure, prefer a safer, more general true statement over a specific but risky one.
Return a confidence score between 0 and 1 reflecting how clearly a single topic is identifiable in this transcript chunk. If the chunk is too short, off-topic chatter, or ambiguous between multiple topics, return a low confidence score (below 0.4) rather than guessing.
Base this only on the transcript chunk provided. Do not use outside context or assume information not present in the text.`
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      topic: parsed.topic || '',
      search_query: parsed.search_query || '',
      fun_fact: parsed.fun_fact || '',
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0
    };
  } catch (err) {
    console.error('[extractTopic] Gemini call failed:', err?.message || err);
    return { ...EMPTY_RESULT, error: err?.message || 'extract_failed' };
  }
}
