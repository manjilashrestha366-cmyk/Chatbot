const express = require('express');
const { queryDocumentChunks, getLocalDocuments } = require('../utils/vectorDb');
const { generateAnswerAndSummary } = require('../utils/llm');

const router = express.Router();

// POST /api/query
router.post('/query', async (req, res) => {
  try {
    const { query, documentId, provider } = req.body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({ error: 'Query cannot be empty.' });
    }

    // 1. Retrieve relevant chunks from Vector DB (Pinecone or local TF-IDF fallback)
    const relevantChunks = await queryDocumentChunks(query.trim(), documentId);

    // 2. Generate structured answer, summary, and key points using LLM
    const response = await generateAnswerAndSummary(query.trim(), relevantChunks, provider);

    // 3. Assemble sources list
    const sources = [...new Set(relevantChunks.filter(c => c.score > 0).map(c => c.source))];

    console.log(`🔍 Query: "${query.trim()}" → ${sources.length} matching sources`);

    res.json({
      answer: response.answer,
      summary: response.summary,
      keyPoints: response.keyPoints,
      sources,
    });
  } catch (err) {
    console.error('Query route error:', err);
    if (err.message.includes('Gemini free quota exceeded')) {
      return res.status(429).json({ error: err.message });
    }
    res.status(500).json({ error: err.message || 'Failed to process query.' });
  }
});

// GET /api/documents
router.get('/documents', (_req, res) => {
  try {
    const docs = getLocalDocuments();
    res.json({ documents: docs });
  } catch (err) {
    console.error('Get documents error:', err);
    res.status(500).json({ error: 'Failed to retrieve documents.' });
  }
});

module.exports = router;
