require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const uploadRouter = require('./routes/upload');
const queryRouter = require('./routes/query');

const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Parse JSON bodies before any route handling
app.use(express.json());

// Routes
app.use('/api', uploadRouter);
app.use('/api', queryRouter);

// Provider setup & helper functions

const hasGemini = () => !!process.env.GEMINI_API_KEY; const hasHuggingFace = () => !!process.env.HUGGINGFACE_API_KEY;

const getActiveProviderName = () => {
  if (hasGemini()) return 'Google Gemini';
  if (hasHuggingFace()) return `Hugging Face (${process.env.HUGGINGFACE_MODEL || 'default model'})`;
  return 'Local Extractive Fallback (TF-IDF)';
};

console.log(`🤖 Active Direct Chat Provider: ${getActiveProviderName()}`);

// Dynamic /chat route routing to whichever provider is active (or forced via request body)
app.post('/chat', async (req, res) => {
  try {
    const { prompt, provider } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }
    // Greeting shortcut
    const lowerPrompt = prompt.toLowerCase().trim();
    const greetings = ['hi', 'hello', 'hey', 'greetings', 'yo', 'sup', 'good morning', 'good afternoon', 'good evening'];
    if (greetings.includes(lowerPrompt) || lowerPrompt === '') {
      const greetingResponse = "Hello! 😊 Welcome to Nexus AI! I'm here to help you with your documents. You can upload a file and ask to summarize, analyze, or ask questions about its content. How can I assist you today?";
      return res.json({ response: greetingResponse });
    }

    // Determine chosen provider. Force if specified, otherwise use priority list.
    let chosenProvider = provider;
    if (!chosenProvider) {
      if (hasGemini()) chosenProvider = 'gemini';
      else if (hasHuggingFace()) chosenProvider = 'huggingface';
      else chosenProvider = 'fallback';
    }

    let responseText = '';

    if (chosenProvider === 'gemini') {
      if (!hasGemini()) {
        return res.status(400).json({ error: 'Gemini provider is not configured (missing key).' });
      }
      try {
        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
        const result = await model.generateContent(prompt);
        responseText = result.response.text();
      } catch (err) {
        const errMsg = err.message || '';
        const isQuotaExceeded = errMsg.includes('429') || 
                                errMsg.toLowerCase().includes('resource_exhausted') || 
                                errMsg.toLowerCase().includes('quota exceeded') ||
                                errMsg.toLowerCase().includes('rate limit');
        if (isQuotaExceeded) {
          return res.status(429).json({ error: "Gemini free quota exceeded. Please switch provider." });
        }
        throw err;
      }
    } else if (chosenProvider === 'huggingface') {
      if (!hasHuggingFace()) {
        return res.status(400).json({ error: 'Hugging Face provider is not configured (missing key).' });
      }
      const modelName = process.env.HUGGINGFACE_MODEL || 'mistralai/Mistral-7B-Instruct-v0.3';
      const url = `https://api-inference.huggingface.co/models/${modelName}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: { max_new_tokens: 1000, temperature: 0.2 }
        })
      });
      if (!response.ok) {
        throw new Error(`Hugging Face API error: ${response.statusText}`);
      }
      const data = await response.json();
      if (Array.isArray(data) && data[0] && data[0].generated_text) {
        responseText = data[0].generated_text;
        if (responseText.startsWith(prompt)) {
          responseText = responseText.substring(prompt.length);
        }
      } else if (data.generated_text) {
        responseText = data.generated_text;
      } else {
        throw new Error("Unexpected Hugging Face response format");
      }
    } else {
      responseText = `Local Fallback Mode: Received prompt: "${prompt}". Please configure an LLM provider key in your backend .env to get intelligent responses.`;
    }

    res.json({ response: responseText });
  } catch (err) {
    console.error('Chat routing error:', err);
    res.status(500).json({ error: err.message || 'Failed to generate chat response.' });
  }
});

// Expose /api/chat as well for consistency
app.use('/api/chat', async (req, res) => {
  res.redirect(307, '/chat');
});


// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Dynamic Port Allocation and Error Handling
const defaultPort = process.env.PORT ? parseInt(process.env.PORT) : 0; // 0 lets OS pick a free port
const fallbackPort = 0; // fallback not needed when using dynamic port

function startServer(port, attempt = 1) {
  const server = app.listen(port, () => {
    const actualPort = server.address().port;
    console.log(`🚀 Backend server successfully running on http://localhost:${actualPort}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      if (attempt >= 10) {
        console.error(`❌ Port ${port} is still in use after ${attempt} attempts. Exiting.`);
        process.exit(1);
      }
      const newPort = port + 1;
      console.warn(`⚠️ Port ${port} is in use. Trying next port ${newPort} (attempt ${attempt})...`);
      startServer(newPort, attempt + 1);
    } else {
      console.error('Server execution error:', err);
      process.exit(1);
    }
  });
}
startServer(defaultPort);
