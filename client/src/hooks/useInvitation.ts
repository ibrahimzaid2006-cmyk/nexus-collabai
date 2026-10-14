import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { Invitation, Workspace } from "@/types";

export function useInvitation(token?: string) {
  return useQuery({
    queryKey: ["invitation", token],
    queryFn: async () => {
      const { data } = await api.get<{ invitation: Invitation }>(`/api/invitations/${token}`);
      return data.invitation;
    },
    enabled: Boolean(token),
    retry: false,
  });
}

export function useAcceptInvitation(token: string) {
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ workspace: Workspace; alreadyMember?: boolean }>(
        `/api/invitations/${token}/accept`
      );
      return data;
    },
  });
}
