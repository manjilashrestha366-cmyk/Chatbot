const express = require('express');
const multer = require('multer');
const officeParser = require('officeparser');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const path = require('path');
const fs = require('fs');
const { upsertDocumentChunks } = require('../utils/vectorDb');

const router = express.Router();

// Configure multer for file uploads
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, and PPTX files are allowed.'));
    }
  },
});

// Helper: chunk text into ~500-char segments
function chunkText(text, chunkSize = 500, overlap = 50) {
  if (!text) return [];
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end).trim());
    start += chunkSize - overlap;
  }
  return chunks.filter((c) => c.length > 0);
}

// POST /api/upload
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const filePath = req.file.path;
    let rawText = '';

    try {
      // Parse PDF, DOCX, or PPTX into AST, then extract plain text
      console.log(`Attempting to parse ${req.file.originalname} via officeParser...`);
      const parsedDoc = await officeParser.parseOffice(filePath);
      rawText = await parsedDoc.toText();

      if (!rawText || rawText.trim().length === 0) {
        throw new Error('Extracted text is empty');
      }
    } catch (parseErr) {
      console.warn('OfficeParser failed or returned empty text. Trying fallback parser...', parseErr.message);
      try {
        if (ext === '.pdf') {
          console.log('Using pdf-parse fallback...');
          const dataBuffer = fs.readFileSync(filePath);
          const parsedPdf = await pdfParse(dataBuffer);
          rawText = parsedPdf.text;
        } else if (ext === '.docx') {
          console.log('Using mammoth fallback...');
          const parsedDocx = await mammoth.extractRawText({ path: filePath });
          rawText = parsedDocx.value;
        } else {
          throw parseErr;
        }

        if (!rawText || rawText.trim().length === 0) {
          throw new Error('Fallback parser also returned empty text');
        }
      } catch (fallbackErr) {
        console.error('All parsers failed:', fallbackErr);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        return res.status(500).json({ error: `Failed to extract text: ${fallbackErr.message}` });
      }
    }

    // Chunk the text
    const chunks = chunkText(rawText);

    // Store in our Vector DB / local store
    const docId = `doc_${Date.now()}`;
    await upsertDocumentChunks(docId, chunks, req.file.originalname);

    // Clean up the uploaded file from temp folder
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    console.log(`📄 Uploaded "${req.file.originalname}" → ${chunks.length} chunks`);

    res.json({
      success: true,
      documentId: docId,
      filename: req.file.originalname,
      chunkCount: chunks.length,
      textLength: rawText.length,
      preview: rawText.substring(0, 300) + (rawText.length > 300 ? '...' : ''),
    });
  } catch (err) {
    console.error('Upload route error:', err);
    res.status(500).json({ error: err.message || 'Failed to process file.' });
  }
});

// Multer error handler
router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
});

module.exports = router;
