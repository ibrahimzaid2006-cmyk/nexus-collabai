import { useNavigate, useParams, Link } from "react-router-dom";
import { Users, CheckCircle, AlertTriangle, ArrowRight, LogOut, ArrowLeft } from "lucide-react";
import { useAcceptInvitation, useInvitation } from "@/hooks/useInvitation";
import { useCurrentUser, useLogout } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/authStore";
import { GoogleLoginButton } from "@/features/auth/GoogleLoginButton";
import { Spinner } from "@/components/ui/Spinner";
import { Starfield } from "@/components/layout/Starfield";
import { useUIStore } from "@/store/uiStore";

export function InvitePage() {
  const { token } = useParams();
  const { data: invitation, isLoading, isError, error, isFetching: invitationFetching } = useInvitation(token);
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const authStatus = useAuthStore((s) => s.status);
  const acceptInvitation = useAcceptInvitation(token as string);
  const logout = useLogout();
  const navigate = useNavigate();
  const addNotification = useUIStore((s) => s.addNotification);

  // If a user just completed authentication, hold on loading until the invitation query re-validates with the active session
  const isInvitationHydratingWithUser = Boolean(
    user && invitation && !invitation.currentUserEmail && invitationFetching
  );

  if (isLoading || userLoading || authStatus === "loading" || isInvitationHydratingWithUser) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Starfield />
        <Spinner />
      </div>
    );
  }

  // Handle invitation errors (expired, revoked, removed, not found)
  if (isError || !invitation) {
    const errorMsg =
      (error as any)?.response?.data?.message ||
      (error as any)?.message ||
      "";

    let title = "This invitation isn't valid";
    let description = "It may have expired or been revoked by the workspace administrator.";

    if (errorMsg.includes("expired")) {
      title = "Invitation Expired";
      description = "This invitation has expired. Please contact the workspace owner to request a fresh invitation.";
    } else if (errorMsg.includes("revoked")) {
      title = "Invitation Revoked";
      description = "This invitation link was revoked by the workspace administrator.";
    } else if (errorMsg.includes("ended") || errorMsg.includes("rejoin")) {
      title = "Membership Ended";
      description = "Your membership in this workspace has ended. Please request a new invitation from the workspace owner.";
    } else if (errorMsg.includes("no longer exists")) {
      title = "Workspace Not Found";
      description = "The workspace associated with this invitation has been deleted.";
    }

    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <Starfield />
        <div className="panel max-w-md p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-ink-100">{title}</h2>
          <p className="mt-2 text-sm text-ink-400 leading-relaxed">{description}</p>
          <div className="mt-6 flex justify-center">
            <Link to="/dashboard" className="btn-secondary text-xs flex items-center gap-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const workspaceName =
    invitation.workspace?.name ||
    (typeof invitation.workspaceId === "object" ? (invitation.workspaceId as any).name : "this workspace");

  const workspaceId =
    invitation.workspace?.id ||
    (typeof invitation.workspaceId === "object" ? (invitation.workspaceId as any)._id : invitation.workspaceId);

  const handleAccept = async () => {
    try {
      const res = await acceptInvitation.mutateAsync();
      addNotification(`Welcome to ${workspaceName}!`, "success");
      navigate(`/workspace/${res.workspace._id}`);
    } catch (err: any) {
      addNotification(
        err?.response?.data?.message || err?.message || "Failed to accept invitation",
        "error"
      );
    }
  };

  const handleSwitchAccount = async () => {
    const invitePath = token ? `/invite/${token}` : undefined;
    try {
      await logout.mutateAsync(invitePath ? { redirectTo: invitePath } : undefined);
    } catch {
      // Failure toast and retry state are handled by useLogout()
    }
  };

  const isMember = Boolean(invitation.isMember);
  const isIntendedRecipient = Boolean(
    user &&
      invitation &&
      user.email.toLowerCase().trim() === invitation.email.toLowerCase().trim()
  );
  const isDifferentAccount = Boolean(user && invitation && !isIntendedRecipient);

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <Starfield />
      <div className="panel w-full max-w-md p-8 text-center shadow-2xl backdrop-blur-xl border border-white/[0.08] bg-[#0c1017]/90">
        {/* Case 1: Already an active member of this workspace */}
        {isMember ? (
          <div>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink-100">
              You are already a member
            </h2>
            <p className="mt-2 text-sm text-ink-300">
              You already belong to <span className="font-semibold text-ink-100">{workspaceName}</span>.
            </p>
            <p className="mt-1 text-xs text-ink-500 break-all">
              Signed in as {user?.email}
            </p>
            <div className="mt-6">
              <button
                className="btn-primary w-full flex items-center justify-center gap-2"
                onClick={() => navigate(`/workspace/${workspaceId}`)}
              >
                <span>Go to Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : isDifferentAccount ? (
          /* Case 2: Signed in, but with a DIFFERENT email than the invite recipient */
          <div>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink-100">
              Different Account Signed In
            </h2>
            <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-left text-xs text-amber-200">
              <p className="leading-relaxed">
                This invitation was created specifically for:
              </p>
              <p className="mt-1 font-mono font-medium text-amber-300 break-all">{invitation.email}</p>
              <p className="mt-2 pt-2 border-t border-amber-500/20 text-ink-400">
                You are currently signed in as:{" "}
                <span className="font-mono text-ink-200 break-all">{user?.email}</span>
              </p>
            </div>
            <p className="mt-3 text-xs text-ink-400">
              Please sign in with the invited email address to join this workspace.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                className="btn-secondary w-full flex items-center justify-center gap-2"
                onClick={handleSwitchAccount}
                disabled={logout.isPending}
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {logout.isPending
                    ? "Signing out..."
                    : logout.isError
                      ? "Retry Switch Account"
                      : "Switch Account"}
                </span>
              </button>
              <Link to="/dashboard" className="btn-ghost text-xs text-ink-400 hover:text-ink-200">
                Back to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          /* Case 3: Intended recipient (or signed-out visitor) */
          <div>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-signal-500/10 text-signal-400 border border-signal-500/20 shadow-glow-subtle">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-semibold text-ink-100">
              Join {workspaceName}
            </h2>
            <p className="mt-2 text-sm text-ink-300">
              You've been invited as a{invitation.role === "admin" ? "n" : ""}{" "}
              <span className="font-semibold text-signal-300 capitalize">{invitation.role}</span>.
            </p>
            <p className="mt-1 text-xs text-ink-400">
              Invitation reserved for: <span className="font-medium text-ink-200 break-all">{invitation.email}</span>
            </p>

            <div className="mt-6">
              {user ? (
                <button
                  className="btn-primary w-full flex items-center justify-center gap-2"
                  onClick={handleAccept}
                  disabled={acceptInvitation.isPending}
                >
                  <span>{acceptInvitation.isPending ? "Joining..." : "Accept invitation"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex flex-col items-center">
                  <p className="mb-3 text-xs text-ink-400">
                    Sign in with your Google account to accept:
                  </p>
                  <GoogleLoginButton redirectTo={`/invite/${token}`} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
