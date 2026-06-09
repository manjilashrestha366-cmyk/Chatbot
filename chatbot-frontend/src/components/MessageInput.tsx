import React, { useState, useRef } from 'react';
import { Send, Paperclip, X, Loader2 } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { addMessage, setLoading, setError, addDocument, setUploadProgress, setProvider } from '../store/chatSlice';
import type { RootState } from '../store/store';
import { messageSchema, fileSchema } from '../utils/validation';
import { uploadDocument, queryDocument } from '../utils/apiService';

const MessageInput: React.FC = () => {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dispatch = useDispatch();
  const isLoading = useSelector((state: RootState) => state.chat.isLoading);
  const activeDocumentId = useSelector((state: RootState) => state.chat.activeDocumentId);
  const uploadProgress = useSelector((state: RootState) => state.chat.uploadProgress);
  const selectedProvider = useSelector((state: RootState) => state.chat.selectedProvider);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      try {
        fileSchema.parse(selectedFile);
        setFile(selectedFile);
        dispatch(setError(null));
      } catch (err) {
        if (err && typeof err === 'object' && 'errors' in err && Array.isArray((err as { errors: { message: string }[] }).errors)) {
          dispatch(setError((err as { errors: { message: string }[] }).errors[0].message));
        } else if (err instanceof Error) {
          dispatch(setError(err.message));
        } else {
          dispatch(setError('Invalid file.'));
        }
      }
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // If there's a file, handle upload first
    if (file) {
      try {
        const userMessage = {
          id: Date.now().toString(),
          sender: 'user' as const,
          text: text.trim() || `Uploading document: ${file.name}`,
          file: { name: file.name, type: file.type },
          timestamp: Date.now(),
        };

        dispatch(addMessage(userMessage));
        dispatch(setLoading(true));
        dispatch(setError(null));
        dispatch(setUploadProgress(0));

        const uploadResult = await uploadDocument(file, (percent) => {
          dispatch(setUploadProgress(percent));
        });

        dispatch(addDocument({
          id: uploadResult.documentId,
          filename: uploadResult.filename,
          chunkCount: uploadResult.chunkCount,
          textLength: uploadResult.textLength,
          uploadedAt: new Date().toISOString(),
        }));

        dispatch(setUploadProgress(100));

        // Auto-query for a summary of the uploaded document
        const queryResult = await queryDocument(
          'Summarize the main content of this document',
          uploadResult.documentId,
          selectedProvider
        );

        dispatch(addMessage({
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: queryResult.answer,
          analysis: {
            summary: queryResult.summary,
            keyPoints: queryResult.keyPoints,
            sources: queryResult.sources,
          },
          timestamp: Date.now(),
        }));

        setText('');
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (err) {
        const axiosError = err as { response?: { data?: { error?: string } }; message?: string };
        const errorMsg = axiosError.response?.data?.error || axiosError.message || 'Upload failed.';
        dispatch(setError(errorMsg));
      } finally {
        dispatch(setLoading(false));
        dispatch(setUploadProgress(0));
      }
      return;
    }

    // Text-only query
    try {
      messageSchema.parse({ text });

      const userMessage = {
        id: Date.now().toString(),
        sender: 'user' as const,
        text,
        timestamp: Date.now(),
      };

      dispatch(addMessage(userMessage));
      setText('');
      dispatch(setLoading(true));
      dispatch(setError(null));

      const queryResult = await queryDocument(text, activeDocumentId || undefined, selectedProvider);

      dispatch(addMessage({
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: queryResult.answer,
        analysis: {
          summary: queryResult.summary,
          keyPoints: queryResult.keyPoints,
          sources: queryResult.sources,
        },
        timestamp: Date.now(),
      }));
    } catch (err) {
      if (err && typeof err === 'object' && 'errors' in err && Array.isArray((err as { errors: { message: string }[] }).errors)) {
        dispatch(setError((err as { errors: { message: string }[] }).errors[0].message));
      } else {
        const axiosError = err as { response?: { data?: { error?: string } }; message?: string };
        const errorMsg = axiosError.response?.data?.error || axiosError.message || 'Query failed.';
        dispatch(setError(errorMsg));
      }
    } finally {
      dispatch(setLoading(false));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="p-3 md:p-4 bg-[#0a0a14]/80 backdrop-blur-xl border-t border-purple-500/15">
      {/* Upload progress bar */}
      {isLoading && uploadProgress > 0 && uploadProgress < 100 && (
        <div className="mb-3 px-1">
          <div className="flex justify-between text-[11px] text-purple-300/80 mb-1.5">
            <span>Uploading & analyzing...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="w-full bg-white/[0.05] rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-purple-500 via-blue-500 to-purple-500 h-1.5 rounded-full transition-all duration-300 shimmer"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* File chip */}
      {file && (
        <div className="flex items-center gap-2.5 mb-3 p-2.5 bg-purple-900/20 rounded-xl max-w-sm border border-purple-500/30">
          <div className="w-8 h-8 rounded-lg bg-purple-500/15 flex items-center justify-center">
            <Paperclip size={14} className="text-purple-400" />
          </div>
          <span className="text-sm text-purple-200/90 truncate flex-1">{file.name}</span>
          <button
            onClick={handleRemoveFile}
            className="text-purple-400/60 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-colors"
            aria-label="Remove file"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2 relative">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          accept=".pdf,.docx,.pptx"
          id="file-upload-input"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-3 text-gray-500 hover:text-purple-400 transition-all bg-white/[0.03] rounded-xl border border-white/[0.06] hover:border-purple-500/30 hover:bg-purple-500/5"
          disabled={isLoading}
          aria-label="Upload file"
        >
          <Paperclip size={19} />
        </button>

        <select
          value={selectedProvider}
          onChange={(e) => dispatch(setProvider(e.target.value as any))}
          className="p-3 bg-white/[0.03] text-purple-300 text-xs rounded-xl border border-white/[0.06] focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/20 outline-none transition-all cursor-pointer h-[48px] max-w-[140px] md:max-w-[180px]"
          disabled={isLoading}
          aria-label="Select AI Provider"
        >

          <option value="gemini" className="bg-[#0a0a14]">Gemini (Free)</option>
          <option value="huggingface" className="bg-[#0a0a14]">Hugging Face (Free)</option>
        </select>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask something about your document..."
          className="flex-1 max-h-32 min-h-[48px] p-3 bg-white/[0.03] text-gray-100 rounded-xl border border-white/[0.06] focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/20 outline-none resize-none transition-all placeholder:text-gray-600 text-sm"
          disabled={isLoading}
          aria-label="Message input"
          id="message-textarea"
        />

        <button
          type="submit"
          disabled={isLoading || (!text.trim() && !file)}
          className="p-3 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center neon-glow"
          aria-label="Send message"
          id="send-button"
        >
          {isLoading ? (
            <Loader2 size={19} className="animate-spin" />
          ) : (
            <Send size={19} />
          )}
        </button>
      </form>
    </div>
  );
};

export default MessageInput;
