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

export function useMultipleFilesUpload() {
  return useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }
      const { data } = await api.post<{ attachments: MessageAttachment[] }>("/api/uploads/files", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.attachments;
    },
  });
}

export interface EnhancePromptParams {
  prompt: string;
  model?: string;
  provider?: string;
}

export function usePromptEnhancer() {
  return useMutation({
    mutationFn: async (input: string | EnhancePromptParams) => {
      const payload = typeof input === "string" ? { prompt: input } : input;
      const { data } = await api.post<{ enhancedPrompt: string }>("/api/ai/enhance-prompt", payload);
      return data.enhancedPrompt;
    },
  });
}
