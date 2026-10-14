import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { Workspace, WorkspaceMember, Invitation } from "@/types";

export function useWorkspaces() {
  return useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const { data } = await api.get<{ workspaces: Workspace[] }>("/api/workspaces");
      return data.workspaces;
    },
  });
}

export function useWorkspace(workspaceId?: string) {
  return useQuery({
    queryKey: ["workspaces", workspaceId],
    queryFn: async () => {
      const { data } = await api.get<{ workspace: Workspace; myRole: string }>(
        `/api/workspaces/${workspaceId}`
      );
      return data;
    },
    enabled: Boolean(workspaceId),
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data } = await api.post<{ workspace: Workspace }>("/api/workspaces", { name });
      return data.workspace;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspaces"] }),
  });
}

export function useWorkspaceMembers(workspaceId?: string) {
  return useQuery({
    queryKey: ["workspaces", workspaceId, "members"],
    queryFn: async () => {
      const { data } = await api.get<{ members: WorkspaceMember[] }>(
        `/api/workspaces/${workspaceId}/members`
      );
      return data.members;
    },
    enabled: Boolean(workspaceId),
  });
}

export function useRemoveMember(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/api/workspaces/${workspaceId}/members/${userId}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workspaces", workspaceId, "members"] }),
  });
}

export function useCreateInvitation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: "admin" | "member" }) => {
      const { data } = await api.post<{ inviteUrl: string }>(
        `/api/workspaces/${workspaceId}/invitations`,
        { email, role }
      );
      return data.inviteUrl;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workspaces", workspaceId, "invitations"] });
    },
  });
}

export function useDeleteWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (workspaceId: string) => { await api.delete(`/api/workspaces/${workspaceId}`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces"] }),
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name?: string; description?: string }) => {
      const { data } = await api.patch(`/api/workspaces/${workspaceId}`, body);
      return data.workspace;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces"] }),
  });
}

export function useCreateLinkInvitation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: "admin" | "member" }) => {
      const { data } = await api.post<{ inviteUrl: string }>(
        `/api/workspaces/${workspaceId}/invitations/link`,
        { email, role }
      );
      return data.inviteUrl;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workspaces", workspaceId, "invitations"] });
    },
  });
}

export function useWorkspaceInvitations(workspaceId?: string) {
  return useQuery({
    queryKey: ["workspaces", workspaceId, "invitations"],
    queryFn: async () => {
      const { data } = await api.get<{ invitations: Invitation[] }>(
        `/api/workspaces/${workspaceId}/invitations`
      );
      return data.invitations;
    },
    enabled: Boolean(workspaceId),
  });
}

export function useRevokeInvitation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      await api.delete(`/api/workspaces/${workspaceId}/invitations/${invitationId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workspaces", workspaceId, "invitations"] });
    },
  });
}

