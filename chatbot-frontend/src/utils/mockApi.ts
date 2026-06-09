import type { Message } from '../store/chatSlice';

export const mockRAGBackend = async (messageText: string, file?: File): Promise<Message> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      let responseText = `I received your message: "${messageText}".`;
      if (file) {
        responseText += ` I also analyzed the document "${file.name}". Based on its contents, the answer to your query is that the document discusses various related topics in detail.`;
      } else {
        responseText += ` Since no file was attached, this is a generic response based on my default knowledge base.`;
      }

      resolve({
        id: Date.now().toString(),
        sender: 'bot',
        text: responseText,
        timestamp: Date.now(),
      });
    }, 2000); // Simulate network delay
  });
};
