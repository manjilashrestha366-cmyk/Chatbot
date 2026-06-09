const { GoogleGenerativeAI } = require('@google/generative-ai');

// --- Client Setup ---
// Priority: Gemini (free) → Hugging Face → local fallback
let geminiModel = null;

const hasGeminiKey = () => !!process.env.GEMINI_API_KEY;
const hasHuggingFace = () => !!process.env.HUGGINGFACE_API_KEY;

if (hasGeminiKey()) {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    console.log('✅ Google Gemini initialized (free tier). Genuine summarization enabled.');
  } catch (err) {
    console.warn('⚠️ Failed to initialize Gemini:', err.message);
  }
}

if (hasHuggingFace()) {
  console.log('✅ Hugging Face initialized. Genuine summarization enabled.');
}

if (!geminiModel && !hasHuggingFace()) {
  console.log('⚠️ No LLM provider configured (Gemini, HuggingFace). Using local extractive fallback (limited quality).');
}

// --- System Prompt ---
const SYSTEM_PROMPT = `You are "Nexus AI", a friendly, professional document analysis assistant.

PERSONALITY RULES:
- Be warm and polite. Start your reply with a brief "Ok!" when the user gives a command.
- If the user greets you (hi, hello, hey), greet them back warmly and ask how you can help.
- If the user says "summarize" or "summary" → provide a thorough, well-structured summary.
- If the user says "analyze" → provide a deep, detailed analysis.
- If the user asks a specific question → answer it directly from the context.
- If the user doesn't give a clear command → politely ask what they'd like you to do (analyze, summarize, or ask a question).
- If the context doesn't contain the answer → respond exactly: "No such type of information present in the document."
- NEVER make up information. Only use what's in the provided context.

OUTPUT FORMAT:
Return a valid JSON object (no markdown fences around it):
{
  "answer": "your main response",
  "summary": "a 2-4 sentence summary of the relevant content, or null",
  "keyPoints": ["key point 1", "key point 2", "key point 3"]
}`;

// Helper to safely parse JSON responses from LLMs
function parseJsonResponse(rawText) {
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      answer: parsed.answer || "I couldn't process that request.",
      summary: parsed.summary || null,
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    };
  } catch (e) {
    console.error('❌ Failed to parse LLM response as JSON:', e.message);
    return { answer: `Error parsing response: ${e.message}`, summary: null, keyPoints: [] };
  }
}

/**
 * Generate genuine answer, summary, and key points from document context.
 * @param {string} query - User query
 * @param {Array<{ text: string, source: string, score: number }>} contextChunks - Retrieved document chunks
 * @param {string} [provider] - Optional provider override
 * @returns {Promise<{ answer: string, summary: string|null, keyPoints: string[] }>}
 */
async function generateAnswerAndSummary(query, contextChunks, provider) {

  const lowerQuery = query.toLowerCase().trim();

  // 1. Handle greetings (no context needed)
  const greetings = ['hi', 'hello', 'hey', 'greetings', 'yo', 'sup', 'good morning', 'good afternoon', 'good evening'];
  if (greetings.includes(lowerQuery) || lowerQuery === '') {
    return {
      answer: "Hello! 😊 Welcome to Nexus AI! I'm here to help you with your documents. You can upload a PDF, DOCX, or PPTX file, and then ask me to **summarize**, **analyze**, or answer specific questions about it. How can I help you today?",
      summary: null,
      keyPoints: [],
    };
  }

  // 2. Check if we have any relevant context
  const validChunks = contextChunks.filter(c => c.score > 0);
  if (validChunks.length === 0) {
    return {
      answer: "No such type of information present in the document.",
      summary: null,
      keyPoints: [],
    };
  }

  // 3. Build the context string from matched chunks
  const contextText = validChunks
    .map((c, i) => `[Source ${i + 1}: ${c.source}]\n${c.text}`)
    .join('\n\n---\n\n');

  let chosenProvider = provider;
  if (!chosenProvider) {
    if (geminiModel) chosenProvider = 'gemini';
    else if (hasHuggingFace()) chosenProvider = 'huggingface';
    else chosenProvider = 'fallback';
  }

  try {
    // Determine provider and attempt generation
    if (chosenProvider === 'gemini') {
      return await generateWithGemini(query, contextText);
    }
    if (chosenProvider === 'huggingface') {
      return await generateWithHuggingFace(query, contextText);
    }
    // Fallback to local
    return generateLocalFallback(query, validChunks);
    } catch (err) {
      // Specific handling for Gemini quota exceeded (429)
      if (chosenProvider === 'gemini' && /429/.test(err.message)) {
        console.warn('⚠️ Gemini quota exceeded, switching provider');
        return { answer: 'Error: Gemini free quota exceeded. Please switch provider.', summary: null, keyPoints: [] };
      }
      console.warn('Provider generation failed, falling back to local extractive method:', err.message);
      // Return fallback result with error info embedded in answer
      const fallback = generateLocalFallback(query, validChunks);
      fallback.answer = `Error: ${err.message}`;
      return fallback;
    }
}

// --- Gemini (FREE) ---
async function generateWithGemini(query, contextText) {
  const prompt = `${SYSTEM_PROMPT}

DOCUMENT CONTEXT:
"""
${contextText}
"""

USER QUERY: ${query}

Respond with ONLY a valid JSON object, no markdown code fences.`;

    try {
      const result = await geminiModel.generateContent(prompt);
      if (!result || !result.response) {
        throw new Error('Gemini returned no response object');
      }
      const rawText = result.response.text().trim();
      if (!rawText) {
        throw new Error('Gemini response was empty');
      }
      const parsed = parseJsonResponse(rawText);
      if (!parsed) {
        throw new Error('Failed to parse Gemini response');
      }
      return parsed;
    } catch (err) {
      console.error('❌ Gemini generation failed:', err.message);
      // Propagate error for fallback handling
      throw err;
    }
}




// --- Local Extractive Fallback (no LLM) ---
function generateLocalFallback(query, validChunks) {
  const lowerQuery = query.toLowerCase();
  const isSummary = lowerQuery.includes('summary') || lowerQuery.includes('summarize');
  const isAnalyze = lowerQuery.includes('analyze') || lowerQuery.includes('analysis');

  // Combine all valid chunk text
  const allText = validChunks.map(c => c.text).join('\n\n');

  // Extract meaningful sentences
  const sentences = allText
    .split(/[.!?\n]+/)
    .map(s => s.trim())
    .filter(s => s.length > 20);

  // Score sentences by relevance to query
  const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const scoredSentences = sentences.map(sentence => {
    const lowerSentence = sentence.toLowerCase();
    let score = 0;
    for (const word of queryWords) {
      if (lowerSentence.includes(word)) score += 2;
    }
    // Bonus for sentences at beginning (likely more important)
    score += sentence.length > 40 ? 1 : 0;
    return { sentence, score };
  });

  scoredSentences.sort((a, b) => b.score - a.score);

  const topSentences = scoredSentences.slice(0, 8).map(s => s.sentence);
  const keyPoints = scoredSentences.slice(0, 3).map(s => s.sentence);

  if (isSummary) {
    const summaryText = topSentences.slice(0, 5).join('. ') + '.';
    return {
      answer: `Ok! Here is the summary based on the document:\n\n${summaryText}`,
      summary: summaryText,
      keyPoints,
    };
  }

  if (isAnalyze) {
    const analysisText = topSentences.join('. ') + '.';
    return {
      answer: `Ok! Here is the analysis of the document:\n\n${analysisText}`,
      summary: topSentences.slice(0, 3).join('. ') + '.',
      keyPoints,
    };
  }

  // General question — return most relevant sentences
  const answerText = topSentences.slice(0, 4).join('. ') + '.';
  return {
    answer: `Ok! Based on the document:\n\n${answerText}`,
    summary: topSentences.slice(0, 2).join('. ') + '.',
    keyPoints,
  };
}

// --- Hugging Face Inference API ---
async function generateWithHuggingFace(query, contextText) {
  try {
    const model = process.env.HUGGINGFACE_MODEL || 'mistralai/Mistral-7B-Instruct-v0.3';
    const url = `https://api-inference.huggingface.co/models/${model}`;
    const token = process.env.HUGGINGFACE_API_KEY;
    const prompt = `${SYSTEM_PROMPT}

DOCUMENT CONTEXT:
"""
${contextText}
"""

USER QUERY: ${query}

Respond with ONLY a valid JSON object, no markdown code fences.`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        inputs: prompt,
        parameters: { max_new_tokens: 1000, temperature: 0.2 }
      })
    });

    if (!response.ok) {
      throw new Error(`Hugging Face response error: ${response.statusText}`);
    }

    const data = await response.json();
    let rawText = '';
    if (Array.isArray(data) && data[0] && data[0].generated_text) {
        rawText = data[0].generated_text;
        if (rawText.startsWith(prompt)) {
          rawText = rawText.substring(prompt.length);
        }
      } else if (data.generated_text) {
        rawText = data.generated_text;
      } else if (data.error) {
        throw new Error(`Hugging Face API error: ${data.error}`);
      } else {
        throw new Error("Unexpected Hugging Face response format");
      }

    rawText = rawText.trim();
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      answer: parsed.answer || "I couldn't process that request.",
      summary: parsed.summary || null,
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    };
  } catch (err) {
    console.error('❌ Hugging Face generation failed:', err.message);
    throw err;
  }
}

module.exports = {
  generateAnswerAndSummary,
};
