import { MoreVertical, ShieldCheck, UserX } from "lucide-react";
import { useState } from "react";
import { useRemoveMember, useWorkspaceMembers } from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { WorkspaceMember } from "@/types";
import { usePresence } from "@/hooks/usePresence";

interface PopulatedUser {
  _id: string;
  name: string;
  email: string;
  profileImage?: string;
}

export function MemberList({ workspaceId, canManage }: { workspaceId: string; canManage: boolean }) {
  const { data: members, isLoading } = useWorkspaceMembers(workspaceId);
  const removeMember = useRemoveMember(workspaceId);
  const [pendingRemoval, setPendingRemoval] = useState<WorkspaceMember | null>(null);
  const { isOnline } = usePresence(workspaceId);

  if (isLoading) return <p className="text-sm text-ink-500">Loading members…</p>;

  return (
    <div className="flex flex-col divide-y divide-ink-700">
      {members?.map((member) => {
        const user = member.userId as unknown as PopulatedUser;
        const online = isOnline(user._id);
        return (
          <div key={member._id} className="flex items-center gap-3 py-3">
            <div className="relative">
              <Avatar name={user.name} src={user.profileImage} />
              <div className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-ink-950 ${online ? 'bg-green-500 animate-pulse' : 'bg-gray-500'}`} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink-100">{user.name}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
            </div>
            <Badge variant={member.role === "owner" ? "signal" : member.role === "admin" ? "aurora" : "default"}>
              {member.role === "owner" && <ShieldCheck className="mr-1 h-3 w-3" />}
              {member.role}
            </Badge>
            {canManage && member.role !== "owner" && (
              <button
                className="btn-ghost !px-1.5 text-red-400 hover:!text-red-300"
                title="Remove member"
                onClick={() => setPendingRemoval(member)}
              >
                <UserX className="h-4 w-4" />
              </button>
            )}
          </div>
        );
      })}

      <ConfirmDialog
        open={Boolean(pendingRemoval)}
        title="Remove member"
        message={`Remove ${(pendingRemoval?.userId as unknown as PopulatedUser)?.name ?? "this member"} from the workspace? They'll lose access to every shared chat here.`}
        confirmLabel="Remove"
        danger
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (pendingRemoval) removeMember.mutate((pendingRemoval.userId as unknown as PopulatedUser)._id);
          setPendingRemoval(null);
        }}
      />
    </div>
  );
}

export function MoreVerticalIcon() {
  return <MoreVertical className="h-4 w-4" />;
}
