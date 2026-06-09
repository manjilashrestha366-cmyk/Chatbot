const { Pinecone } = require('@pinecone-database/pinecone');

// Initialize in-memory store for fallback mode
const localStore = new Map();

// Helper to determine if we can use real Pinecone
const hasVectorDbKeys = () => {
  return !!(process.env.PINECONE_API_KEY);
};

let pineconeClient = null;

if (hasVectorDbKeys() && process.env.PINECONE_API_KEY) {
  try {
    pineconeClient = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY,
    });
    console.log('✅ Pinecone vector DB initialized for semantic search.');
  } catch (error) {
    console.warn('⚠️ Failed to initialize Pinecone. Falling back to local search.', error.message);
  }
} else {
  console.log('ℹ️ Running local TF-IDF search (no Pinecone). Works well for single-document analysis.');
}

/**
 * Tokenize text into normalized words for TF-IDF matching.
 */
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1);
}

/**
 * Compute TF-IDF-like relevance score between query and a chunk.
 * Uses term frequency * inverse document frequency approximation.
 */
function computeRelevanceScore(queryTokens, chunkText, allChunks) {
  const chunkTokens = tokenize(chunkText);
  if (chunkTokens.length === 0) return 0;

  let score = 0;
  const chunkTokenSet = new Set(chunkTokens);

  // Count how many chunks contain each query token (for IDF)
  for (const qt of queryTokens) {
    if (!chunkTokenSet.has(qt)) continue;

    // Term frequency in this chunk
    const tf = chunkTokens.filter(t => t === qt).length / chunkTokens.length;

    // Inverse document frequency (how rare is this word across all chunks)
    const docsWithTerm = allChunks.filter(c => tokenize(c).includes(qt)).length;
    const idf = Math.log(1 + allChunks.length / (1 + docsWithTerm));

    score += tf * idf;
  }

  // Bonus: consecutive query words in chunk (phrase matching)
  const queryPhrase = queryTokens.join(' ');
  if (chunkText.toLowerCase().includes(queryPhrase)) {
    score *= 2;
  }

  return score;
}

/**
 * Upsert document chunks into vector database or local fallback store.
 */
async function upsertDocumentChunks(docId, chunks, filename) {
  // Always save in local store
  localStore.set(docId, {
    id: docId,
    filename,
    chunks,
    uploadedAt: new Date().toISOString(),
  });

  if (hasVectorDbKeys() && pineconeClient) {
    try {
      const indexName = process.env.PINECONE_INDEX_NAME || 'nexus-docs';
      const index = pineconeClient.Index(indexName);

      const batchSize = 100;
      for (let i = 0; i < chunks.length; i += batchSize) {
        const chunkBatch = chunks.slice(i, i + batchSize);

        // TODO: Replace with Gemini or HuggingFace embeddings
        console.warn('Pinecone is configured but embeddings generation needs to be updated to use Gemini/HuggingFace.');
        // This is a placeholder since OpenAI is removed.
      }
      return true;
    } catch (err) {
      console.error('❌ Error upserting to Pinecone:', err);
    }
  }

  console.log(`📄 Saved ${chunks.length} chunks to local store for ${filename}`);
  return true;
}

/**
 * Query for relevant chunks using TF-IDF local search or Pinecone.
 */
async function queryDocumentChunks(queryText, docId, topK = 5) {
  // Try Pinecone first
  if (hasVectorDbKeys() && pineconeClient) {
    try {
      const indexName = process.env.PINECONE_INDEX_NAME || 'nexus-docs';
      const index = pineconeClient.Index(indexName);

      // TODO: Replace with Gemini or HuggingFace embeddings
      console.warn('Pinecone querying needs to be updated to use Gemini/HuggingFace embeddings.');
      
      // Fallthrough to local search for now
    } catch (err) {
      console.error('❌ Error querying Pinecone:', err);
    }
  }

  // --- Local TF-IDF Search ---
  const queryTokens = tokenize(queryText);

  // Gather all chunks to search
  let chunksToSearch = [];
  let allChunkTexts = [];

  if (docId && localStore.has(docId)) {
    const doc = localStore.get(docId);
    chunksToSearch = doc.chunks.map((chunk) => ({ text: chunk, source: doc.filename }));
    allChunkTexts = doc.chunks;
  } else {
    // Search across all uploaded documents
    for (const [, doc] of localStore) {
      doc.chunks.forEach((chunk) => {
        chunksToSearch.push({ text: chunk, source: doc.filename });
        allChunkTexts.push(chunk);
      });
    }
  }

  if (chunksToSearch.length === 0) {
    return [];
  }

  // Handle "summarize" / "analyze" commands — return ALL chunks as relevant
  const lowerQuery = queryText.toLowerCase();
  const isBroadCommand =
    lowerQuery.includes('summarize') || lowerQuery.includes('summary') ||
    lowerQuery.includes('analyze') || lowerQuery.includes('analysis') ||
    lowerQuery.includes('main content') || lowerQuery.includes('overview') ||
    lowerQuery.includes('what is this') || lowerQuery.includes('tell me about');

  if (isBroadCommand) {
    // For broad commands, return evenly-spaced chunks across the document to cover everything
    const step = Math.max(1, Math.floor(chunksToSearch.length / topK));
    const selected = [];
    for (let i = 0; i < chunksToSearch.length && selected.length < topK; i += step) {
      selected.push({ ...chunksToSearch[i], score: 1 });
    }
    return selected;
  }

  // For specific queries, use TF-IDF scoring
  const scored = chunksToSearch.map((chunk) => ({
    ...chunk,
    score: computeRelevanceScore(queryTokens, chunk.text, allChunkTexts),
  }));

  scored.sort((a, b) => b.score - a.score);

  // Return top K that actually have some relevance
  return scored.slice(0, topK);
}

/**
 * Retrieve metadata for all uploaded documents.
 */
function getLocalDocuments() {
  const docs = [];
  for (const [id, doc] of localStore) {
    docs.push({
      id,
      filename: doc.filename,
      chunkCount: doc.chunks.length,
      uploadedAt: doc.uploadedAt,
    });
  }
  return docs;
}

module.exports = {
  upsertDocumentChunks,
  queryDocumentChunks,
  getLocalDocuments,
};
