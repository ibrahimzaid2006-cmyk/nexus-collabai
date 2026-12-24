import { useState } from "react";
import { Check, Copy, Link as LinkIcon, MessageCircle, Trash2, Clock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  useCreateInvitation,
  useCreateLinkInvitation,
  useWorkspaceInvitations,
  useRevokeInvitation,
  useWorkspaceMembers,
} from "@/hooks/useWorkspaces";
import { Avatar } from "@/components/ui/Avatar";
import { useUIStore } from "@/store/uiStore";
import { WorkspaceMember } from "@/types";

interface PopulatedUser {
  _id: string;
  name: string;
  email: string;
  profileImage?: string;
}

export function InviteMemberModal({
  open,
  onClose,
  workspaceId,
  workspaceName,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName?: string;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [inviteType, setInviteType] = useState<"email" | "link">("email");
  const addNotification = useUIStore((s) => s.addNotification);

  const createInvitation = useCreateInvitation(workspaceId);
  const createLinkInvitation = useCreateLinkInvitation(workspaceId);
  const { data: members } = useWorkspaceMembers(workspaceId);
  const { data: pendingInvitations } = useWorkspaceInvitations(workspaceId, { enabled: open });
  const revokeInvitation = useRevokeInvitation(workspaceId);

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleEmailInvite = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    if (!isValidEmail(trimmed)) {
      addNotification("Please enter a valid email address", "error");
      return;
    }
    try {
      const url = await createInvitation.mutateAsync({ email: trimmed, role });
      setInviteUrl(url);
      addNotification(`Invitation created for ${trimmed}`, "success");
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to create invitation",
        "error"
      );
    }
  };

  const handleLinkInvite = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;
    if (!isValidEmail(trimmed)) {
      addNotification("Please enter a valid email address", "error");
      return;
    }
    try {
      const url = await createLinkInvitation.mutateAsync({ email: trimmed, role });
      setInviteUrl(url);
      addNotification(`Invitation link generated for ${trimmed}`, "success");
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to generate invitation link",
        "error"
      );
    }
  };

  const handleRevoke = async (invitationId: string, recipientEmail: string) => {
    try {
      await revokeInvitation.mutateAsync(invitationId);
      addNotification(`Invitation for ${recipientEmail} has been revoked`, "info");
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to revoke invitation",
        "error"
      );
    }
  };

  const handleClose = () => {
    setEmail("");
    setInviteUrl(null);
    setCopied(false);
    setInviteType("email");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={workspaceName ? `Invite Members to ${workspaceName}` : "Invite Members to Workspace"}
    >
      {!inviteUrl ? (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-ink-400 -mt-2">
            Invite teammates to collaborate in this workspace with real-time AI and branching.
          </p>

          <div className="flex bg-[#070a0f] p-1 rounded-xl border border-white/[0.08]">
            <button
              className={`flex-1 text-xs py-1.5 rounded-lg font-medium transition-all ${
                inviteType === "email"
                  ? "bg-indigo-600 text-white shadow-md font-semibold"
                  : "text-ink-400 hover:text-white"
              }`}
              onClick={() => setInviteType("email")}
            >
              Invite via email
            </button>
            <button
              className={`flex-1 text-xs py-1.5 rounded-lg font-medium transition-all ${
                inviteType === "link"
                  ? "bg-indigo-600 text-white shadow-md font-semibold"
                  : "text-ink-400 hover:text-white"
              }`}
              onClick={() => setInviteType("link")}
            >
              Invite via link
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-300">Recipient Email Address</label>
            <input
              className="w-full px-3.5 py-2 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
              type="email"
              placeholder="alex.rivera@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {inviteType === "link" && (
              <p className="mt-1 text-[11px] text-ink-500">
                Links are recipient-specific and cryptographically tied to this email address.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-300">Assign Role</label>
            <select
              className="w-full px-3.5 py-2 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white focus:outline-none focus:border-cyan-500/50 transition-colors cursor-pointer"
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "member")}
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {inviteType === "email" ? (
            <button
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_15px_rgba(99,102,241,0.4)] transition-all disabled:opacity-50 cursor-pointer"
              onClick={handleEmailInvite}
              disabled={createInvitation.isPending || !email.trim()}
            >
              {createInvitation.isPending ? "Sending..." : "Send Invitation"}
            </button>
          ) : (
            <button
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_15px_rgba(99,102,241,0.4)] transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              onClick={handleLinkInvite}
              disabled={createLinkInvitation.isPending || !email.trim()}
            >
              <LinkIcon className="h-4 w-4" />
              <span>{createLinkInvitation.isPending ? "Generating..." : "Generate Recipient Link"}</span>
            </button>
          )}

          {/* Pending Invitations list matching Reference 2 */}
          {pendingInvitations && pendingInvitations.length > 0 && (
            <div className="mt-2 border-t border-white/[0.06] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400 mb-2">
                Pending Invitations
              </p>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between rounded-xl bg-[#090d14] border border-white/[0.06] p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 mr-2">
                      <p className="truncate font-medium text-white">{inv.email}</p>
                      <p className="text-[10px] text-ink-400 mt-0.5">
                        Role: <span className="text-cyan-300 capitalize">{inv.role}</span> • Sent recently
                      </p>
                    </div>
                    <button
                      className="px-2 py-1 rounded-lg text-xs font-medium text-red-400 hover:text-white hover:bg-red-500/20 transition-colors"
                      onClick={() => {
                        const targetId = inv._id || inv.id;
                        if (targetId) handleRevoke(targetId, inv.email);
                      }}
                      disabled={revokeInvitation.isPending}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {members && members.length > 0 && (
            <div className="mt-2 border-t border-white/[0.06] pt-3">
              <p className="text-xs font-medium text-ink-400 mb-2">Members in workspace</p>
              <div className="flex -space-x-2 overflow-hidden">
                {members.slice(0, 5).map((member) => {
                  const rawUser = member.userId;
                  const user: PopulatedUser =
                    rawUser && typeof rawUser === "object"
                      ? (rawUser as unknown as PopulatedUser)
                      : {
                          _id: typeof rawUser === "string" ? rawUser : member._id,
                          name: "Deactivated User",
                          email: "",
                        };
                  return (
                    <div key={member._id} className="inline-block h-8 w-8 rounded-full ring-2 ring-[#0c1017]">
                      <Avatar name={user.name || "User"} src={user.profileImage} size={32} />
                    </div>
                  );
                })}
                {members.length > 5 && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-800 ring-2 ring-ink-950">
                    <span className="text-[10px] font-medium text-ink-300">+{members.length - 5}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4 animate-scale-in">
          <p className="text-sm text-ink-300">Share this link to let people join your workspace.</p>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#090d14] p-2">
            <span className="flex-1 truncate text-xs text-ink-300">{inviteUrl}</span>
            <button
              className="btn-ghost !px-1.5"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(inviteUrl);
                  setCopied(true);
                  addNotification("Invitation link copied", "success");
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  addNotification("Could not copy link automatically. Please copy it manually.", "error");
                }
              }}
            >
              {copied ? <Check className="h-4 w-4 text-branch" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          
          <button 
            className="btn-secondary w-full bg-[#25D366]/10 text-[#25D366] border-[#25D366]/30 hover:bg-[#25D366]/20"
            onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent('Join my workspace: ' + inviteUrl)}`)}
          >
            <MessageCircle className="h-4 w-4 mr-2" /> Share via WhatsApp
          </button>
          
          <button className="btn-secondary w-full" onClick={handleClose}>
            Done
          </button>
        </div>
      )}
    </Modal>
  );
}
