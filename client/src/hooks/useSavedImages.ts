import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { SavedImage } from "@/types";

export interface SaveImagePayload {
  imageUrl: string;
  prompt: string;
  title?: string;
  workspaceId?: string | null;
  source?: "generator" | "chat" | "upload";
  dimensions?: { width: number; height: number };
  format?: string;
  size?: number;
}

export interface ListSavedImagesResponse {
  success: boolean;
  images: SavedImage[];
  totalCount: number;
  hasMore: boolean;
}

export interface SaveImageResponse {
  success: boolean;
  savedImage: SavedImage;
  alreadySaved: boolean;
  message: string;
}

/**
 * Hook to fetch saved AI images with optional workspace and search filtering
 */
export function useSavedImages(params?: {
  workspaceId?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const { workspaceId, search, page = 1, limit = 50 } = params || {};

  return useQuery({
    queryKey: ["saved-images", workspaceId, search, page, limit],
    queryFn: async (): Promise<ListSavedImagesResponse> => {
      const { data } = await api.get<ListSavedImagesResponse>("/api/saved-images", {
        params: {
          workspaceId: workspaceId || undefined,
          search: search || undefined,
          page,
          limit,
        },
      });
      return data;
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * Hook to save an AI image to the library
 */
export function useSaveImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SaveImagePayload): Promise<SaveImageResponse> => {
      const { data } = await api.post<SaveImageResponse>("/api/saved-images", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-images"] });
    },
  });
}

/**
 * Hook to delete a saved image from the library
 */
export function useDeleteSavedImage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (imageId: string): Promise<{ success: boolean; message: string }> => {
      const { data } = await api.delete<{ success: boolean; message: string }>(
        `/api/saved-images/${imageId}`
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-images"] });
    },
  });
}
