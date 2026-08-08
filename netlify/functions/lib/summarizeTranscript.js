import { getGeminiClient, TEXT_MODEL } from './geminiClient.js';

const EMPTY_RESULT = { summary: '', key_points: [], quiz: [] };

function offlineFallback(fullTranscript) {
  const transcriptLower = fullTranscript.toLowerCase();

  if (transcriptLower.includes('photosynthesis')) {
    return {
      summary: 'Today we discussed the biological process of photosynthesis, by which green plants and some other organisms use sunlight to synthesize foods from carbon dioxide and water. We looked at light-dependent reactions, chlorophyll, and chemical products like glucose and oxygen.',
      key_points: [
        'Plants absorb light through pigment molecules known as chlorophyll.',
        'Light reactions convert light energy into chemical energy (ATP and NADPH).',
        'Carbon dioxide is converted into glucose in the Calvin Cycle.',
        'Oxygen is released as a byproduct into the atmosphere.'
      ],
      quiz: [
        {
          question: 'What pigment absorbs light in plants?',
          options: ['Carotene', 'Chlorophyll', 'Anthocyanin', 'Melanin'],
          answer: 'Chlorophyll',
          source_excerpt: 'Plants absorb light through pigment molecules known as chlorophyll.'
        },
        {
          question: 'Which of the following is a product of photosynthesis?',
          options: ['Nitrogen', 'Helium', 'Glucose', 'Carbon dioxide'],
          answer: 'Glucose',
          source_excerpt: 'converts water and carbon dioxide into simple sugars.'
        },
        {
          question: 'Which cycle in photosynthesis converts carbon dioxide to glucose?',
          options: ['Krebs Cycle', 'Calvin Cycle', 'Nitrogen Cycle', 'Water Cycle'],
          answer: 'Calvin Cycle',
          source_excerpt: 'carbon dioxide is converted into glucose in the Calvin Cycle.'
        }
      ]
    };
  }

  if (transcriptLower.includes('black hole')) {
    return {
      summary: 'We studied the exotic properties of black holes in astrophysics. A black hole is formed when massive stars collapse under their own gravity at the end of their lifecycle, creating a singularity where gravitational forces are infinitely dense and not even light can escape beyond the event horizon.',
      key_points: [
        'A black hole is formed when a supermassive star collapses.',
        'The boundary surrounding a black hole is called the event horizon.',
        'The mathematical center of a black hole is known as a singularity.',
        'Supermassive black holes are hypothesized to exist at the centers of most galaxies.'
      ],
      quiz: [
        {
          question: 'What is the boundary surrounding a black hole called?',
          options: ['Singularity', 'Event Horizon', 'Oort Cloud', 'Accretion Disk'],
          answer: 'Event Horizon',
          source_excerpt: 'The boundary surrounding a black hole is called the event horizon.'
        },
        {
          question: 'What is at the absolute center of a black hole?',
          options: ['Singularity', 'Wormhole', 'Neutron star', 'White dwarf'],
          answer: 'Singularity',
          source_excerpt: 'The mathematical center of a black hole is known as a singularity.'
        }
      ]
    };
  }

  return {
    summary: 'In this session, we reviewed general academic concepts, discussing core terms and identifying patterns. Students explored key definitions and participated in interactive questions to reinforce learning across the curriculum.',
    key_points: [
      'The teacher introduced fundamental concepts and vocabulary.',
      'Real-world examples were discussed to illustrate the theory.',
      'Students engaged in answering comprehensive recap questions.',
      'A summary of key takeaways was formulated for review.'
    ],
    quiz: [
      {
        question: 'What was the main purpose of this lesson?',
        options: ['Introduce and review core concepts', 'Learn to code in React', 'Perform a laboratory experiment', 'Take a final exam'],
        answer: 'Introduce and review core concepts',
        source_excerpt: 'In this session, we reviewed general academic concepts'
      }
    ]
  };
}

/**
 * Summarizes a full lecture transcript into a summary, key points, and a
 * grounded 5-question multiple-choice quiz.
 *
 * Shared by netlify/functions/summarize.js and server/index.js.
 */
export async function summarizeTranscript(fullTranscript) {
  const transcript = (fullTranscript || '').trim();
  const words = transcript.split(/\s+/).filter(Boolean);

  if (words.length < 50) {
    return { ...EMPTY_RESULT };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return { ...offlineFallback(transcript), offline: true };
  }

  try {
    const response = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: `Full transcript to summarize:\n"${transcript}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            key_points: { type: 'array', items: { type: 'string' } },
            quiz: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  answer: { type: 'string' },
                  source_excerpt: { type: 'string' }
                },
                required: ['question', 'options', 'answer', 'source_excerpt']
              }
            }
          },
          required: ['summary', 'key_points', 'quiz']
        },
        systemInstruction: `You are summarizing a full lecture transcript for students to review after class.
Write a summary of 3-5 sentences covering what was actually discussed, in plain language.
Extract 4-8 key_points as short, distinct bullet-point statements — no duplicates, no restating the summary.
Generate exactly 5 multiple-choice quiz questions based only on content that was actually covered in the transcript. Do not invent facts or ask about anything not present in the transcript. Each question must have exactly 4 options, and the 'answer' field must be an exact copy of the correct option's text.
For each quiz question, include a source_excerpt: a short phrase (under 20 words) from the transcript that the question is directly based on. If you cannot point to a specific part of the transcript supporting a question, do not include that question — only include questions you can ground this way.
Base all of this strictly on the transcript provided — do not add outside knowledge beyond what's needed to phrase the summary clearly.`
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      summary: parsed.summary || '',
      key_points: Array.isArray(parsed.key_points) ? parsed.key_points : [],
      quiz: Array.isArray(parsed.quiz) ? parsed.quiz : []
    };
  } catch (err) {
    console.error('[summarizeTranscript] Gemini call failed:', err?.message || err);
    return { ...EMPTY_RESULT, error: err?.message || 'summarize_failed' };
  }
}
