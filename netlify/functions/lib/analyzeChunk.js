import { extractTopic } from './extractTopic.js';
import { generateImage } from './generateImage.js';

const CONFIDENCE_THRESHOLD = 0.4;

/**
 * One call that does both steps the UI needs for a rolling transcript
 * chunk: figure out the topic, then (if confident enough) generate the
 * matching image — all server-side, in a single request from the client.
 *
 * This is the key latency fix: the old flow made the browser wait for
 * /api/extract to finish, THEN fire a second request to /api/image-search.
 * Every extra client<->server round trip adds real-world latency (DNS,
 * TLS, cold start). Doing both steps inside one function call removes an
 * entire round trip from the critical path.
 */
export async function analyzeChunk(transcriptChunk) {
  const extraction = await extractTopic(transcriptChunk);

  if (!extraction.topic || extraction.confidence < CONFIDENCE_THRESHOLD) {
    return {
      topic: '',
      search_query: '',
      fun_fact: '',
      confidence: extraction.confidence || 0,
      image: null,
      offline: !!extraction.offline
    };
  }

  const imageResult = await generateImage(extraction.search_query, extraction.topic);

  return {
    topic: extraction.topic,
    search_query: extraction.search_query,
    fun_fact: extraction.fun_fact,
    confidence: extraction.confidence,
    image: imageResult.image,
    images: imageResult.images || null,
    imageSource: imageResult.source || null,
    imageError: imageResult.error || null,
    offline: !!extraction.offline || !!imageResult.offline
  };
}
