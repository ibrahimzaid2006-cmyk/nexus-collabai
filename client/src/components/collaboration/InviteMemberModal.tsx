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
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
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
  const { data: pendingInvitations } = useWorkspaceInvitations(workspaceId);
  const revokeInvitation = useRevokeInvitation(workspaceId);

  const handleEmailInvite = async () => {
    if (!email.trim()) return;
    try {
      const url = await createInvitation.mutateAsync({ email: email.trim(), role });
      setInviteUrl(url);
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to create invitation",
        "error"
      );
    }
  };

  const handleLinkInvite = async () => {
    if (!email.trim()) return;
    try {
      const url = await createLinkInvitation.mutateAsync({ email: email.trim(), role });
      setInviteUrl(url);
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
    <Modal open={open} onClose={handleClose} title="Invite members">
      {!inviteUrl ? (
        <div className="flex flex-col gap-5">
          <div className="flex bg-ink-900 rounded-lg p-1">
            <button
              className={`flex-1 text-xs py-1.5 rounded-md font-medium transition-colors ${
                inviteType === "email" ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-200"
              }`}
              onClick={() => setInviteType("email")}
            >
              Invite via email
            </button>
            <button
              className={`flex-1 text-xs py-1.5 rounded-md font-medium transition-colors ${
                inviteType === "link" ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-200"
              }`}
              onClick={() => setInviteType("link")}
            >
              Invite via link
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs text-ink-400">Recipient Email Address</label>
            <input
              className="input"
              type="email"
              placeholder="teammate@example.com"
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
            <label className="mb-1 block text-xs text-ink-400">Role</label>
            <select
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value as "admin" | "member")}
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <p className="mt-1.5 text-[10px] text-ink-500">
              {role === "admin"
                ? "Admins can manage workspace settings, invites, and members."
                : "Members can participate in all shared chats."}
            </p>
          </div>

          {inviteType === "email" ? (
            <button
              className="btn-primary w-full"
              onClick={handleEmailInvite}
              disabled={createInvitation.isPending || !email.trim()}
            >
              {createInvitation.isPending ? "Sending..." : "Send Invite"}
            </button>
          ) : (
            <button
              className="btn-primary w-full"
              onClick={handleLinkInvite}
              disabled={createLinkInvitation.isPending || !email.trim()}
            >
              <LinkIcon className="h-4 w-4 mr-2" />
              {createLinkInvitation.isPending ? "Generating..." : "Generate Recipient Link"}
            </button>
          )}

          {pendingInvitations && pendingInvitations.length > 0 && (
            <div className="mt-2 border-t border-ink-800 pt-3">
              <p className="text-xs font-medium text-ink-300 mb-2 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-signal" /> Pending Invitations ({pendingInvitations.length})
              </p>
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between rounded-md bg-ink-900/60 border border-ink-800 px-2.5 py-1.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 mr-2">
                      <p className="truncate font-medium text-ink-200">{inv.email}</p>
                      <p className="text-[10px] text-ink-500 capitalize">{inv.role}</p>
                    </div>
                    <button
                      className="btn-ghost !p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded"
                      title="Revoke invitation"
                      onClick={() => {
                        const targetId = inv._id || inv.id;
                        if (targetId) handleRevoke(targetId, inv.email);
                      }}
                      disabled={revokeInvitation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {members && members.length > 0 && (
            <div className="mt-2 border-t border-ink-800 pt-3">
              <p className="text-xs font-medium text-ink-400 mb-2">Members in workspace</p>
              <div className="flex -space-x-2 overflow-hidden">
                {members.slice(0, 5).map((member) => {
                  const user = member.userId as unknown as PopulatedUser;
                  return (
                    <div key={member._id} className="inline-block h-8 w-8 rounded-full ring-2 ring-ink-950">
                      <Avatar name={user.name} src={user.profileImage} size={32} />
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
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-300">Share this link to let people join your workspace.</p>
          <div className="flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-950 p-2">
            <span className="flex-1 truncate text-xs text-ink-300">{inviteUrl}</span>
            <button
              className="btn-ghost !px-1.5"
              onClick={() => {
                navigator.clipboard.writeText(inviteUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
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
