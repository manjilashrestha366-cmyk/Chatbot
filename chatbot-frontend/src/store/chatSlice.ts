import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface Analysis {
  summary: string | null;
  keyPoints: string[];
  sources: string[];
}

export interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  file?: {
    name: string;
    type: string;
  };
  analysis?: Analysis;
  timestamp: number;
}

export interface UploadedDocument {
  id: string;
  filename: string;
  chunkCount: number;
  textLength: number;
  uploadedAt: string;
}

interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  uploadedDocuments: UploadedDocument[];
  activeDocumentId: string | null;
  uploadProgress: number;
  selectedProvider: string;
}

const initialState: ChatState = {
  messages: [
    {
      id: '1',
      sender: 'bot',
      text: 'Hello! 😊 I am **Chatbot**, your interactive document assistant. How can I help you today? Please feel free to upload a PDF, DOCX, or PPTX presentation, or ask me any question about your documents, and I will be delighted to analyze or summarize them for you!',
      timestamp: Date.now(),
    },
  ],
  isLoading: false,
  error: null,
  uploadedDocuments: [],
  activeDocumentId: null,
  uploadProgress: 0,
  selectedProvider: 'huggingface',
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    addMessage(state, action: PayloadAction<Message>) {
      state.messages.push(action.payload);
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    addDocument(state, action: PayloadAction<UploadedDocument>) {
      state.uploadedDocuments.push(action.payload);
      state.activeDocumentId = action.payload.id;
    },
    setActiveDocument(state, action: PayloadAction<string | null>) {
      state.activeDocumentId = action.payload;
    },
    setUploadProgress(state, action: PayloadAction<number>) {
      state.uploadProgress = action.payload;
    },
    setProvider(state, action: PayloadAction<string>) {
      state.selectedProvider = action.payload;
    },
  },
});

export const {
  addMessage,
  setLoading,
  setError,
  addDocument,
  setActiveDocument,
  setUploadProgress,
  setProvider,
} = chatSlice.actions;
export default chatSlice.reducer;
