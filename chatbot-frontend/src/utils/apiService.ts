import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3006/api',
  timeout: 30000,
});

export interface UploadResponse {
  success: boolean;
  documentId: string;
  filename: string;
  chunkCount: number;
  textLength: number;
  preview: string;
}

export interface QueryResponse {
  answer: string;
  summary: string | null;
  keyPoints: string[];
  sources: string[];
}

export interface DocumentInfo {
  id: string;
  filename: string;
  chunkCount: number;
  textLength: number;
  uploadedAt: string;
}

export const uploadDocument = async (
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post<UploadResponse>('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event) => {
      if (event.total && onProgress) {
        const percent = Math.round((event.loaded * 100) / event.total);
        onProgress(percent);
      }
    },
  });

  return response.data;
};

export const queryDocument = async (
  query: string,
  documentId?: string,
  provider?: string
): Promise<QueryResponse> => {
  const response = await api.post<QueryResponse>('/query', {
    query,
    documentId,
    provider,
  });

  return response.data;
};

export const getDocuments = async (): Promise<DocumentInfo[]> => {
  const response = await api.get<{ documents: DocumentInfo[] }>('/documents');
  return response.data.documents;
};

export default api;
