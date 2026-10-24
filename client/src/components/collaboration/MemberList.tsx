import { MoreVertical, ShieldCheck, UserX } from "lucide-react";
import { useState } from "react";
import { useRemoveMember, useWorkspaceMembers, useWorkspaceInvitations } from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";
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
  const { data: pendingInvitations } = useWorkspaceInvitations(workspaceId);
  const removeMember = useRemoveMember(workspaceId);
  const [pendingRemoval, setPendingRemoval] = useState<WorkspaceMember | null>(null);
  const { isOnline } = usePresence(workspaceId);

  if (isLoading) return <p className="text-xs text-ink-500">Loading members…</p>;

  // Avatar background tint helper
  const getAvatarBg = (role?: string) => {
    switch (role) {
      case "owner":
        return "bg-[#334155]";
      case "admin":
        return "bg-[#78350f]";
      case "member":
        return "bg-[#065f46]";
      default:
        return "bg-[#1e293b]";
    }
  };

  return (
    <div className="flex flex-col space-y-3">
      {members?.map((member) => {
        const user = member.userId as unknown as PopulatedUser;
        const online = isOnline(user._id);
        const roleLabel = member.role ? member.role.charAt(0).toUpperCase() + member.role.slice(1) : "Member";

        return (
          <div key={member._id} className="flex items-center justify-between group">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-sm ${getAvatarBg(member.role)}`}>
                  {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white tracking-tight">{user.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
                  <span className="text-[11px] text-ink-400 capitalize">{roleLabel}</span>
                </div>
              </div>
            </div>

            {canManage && member.role !== "owner" && (
              <button
                className="opacity-0 group-hover:opacity-100 p-1 text-ink-500 hover:text-red-400 rounded transition-all"
                title="Remove member"
                onClick={() => setPendingRemoval(member)}
              >
                <UserX className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      })}

      {/* Pending Invitations rendered as Pending Members matching Reference 2 */}
      {pendingInvitations?.map((inv) => (
        <div key={inv._id || inv.id} className="flex items-center justify-between group opacity-90">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs text-white bg-[#1e293b] shrink-0 border border-amber-500/20">
              {inv.email.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white tracking-tight">{inv.email.split("@")[0]}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                <span className="text-[11px] text-amber-400 font-medium">Pending</span>
              </div>
            </div>
          </div>
        </div>
      ))}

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
