import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { WorkspaceContext } from "@/types";

export function useWorkspaceContext(workspaceId?: string) {
  return useQuery({
    queryKey: ["workspace-context", workspaceId],
    queryFn: async () => {
      const { data } = await api.get<{ context: WorkspaceContext }>(`/api/workspaces/${workspaceId}/context`);
      return data.context;
    },
    enabled: Boolean(workspaceId),
  });
}

export function useUpdateWorkspaceContext(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { instructions?: string; knowledgeBase?: string }) => {
      const { data } = await api.patch(`/api/workspaces/${workspaceId}/context`, body);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspace-context", workspaceId] }),
  });
}
