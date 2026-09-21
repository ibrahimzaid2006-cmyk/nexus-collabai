import { useMutation } from "@tanstack/react-query";
import { api } from "@/services/api";
import { MessageAttachment } from "@/types";

export function useImageUpload() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("image", file);
      const { data } = await api.post<{ attachment: MessageAttachment }>("/api/uploads/image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.attachment;
    },
  });
}

export function useFileUpload() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post<{ attachment: MessageAttachment }>("/api/uploads/file", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.attachment;
    },
  });
}

export function usePromptEnhancer() {
  return useMutation({
    mutationFn: async (prompt: string) => {
      const { data } = await api.post<{ enhancedPrompt: string }>("/api/ai/enhance-prompt", { prompt });
      return data.enhancedPrompt;
    },
  });
}
