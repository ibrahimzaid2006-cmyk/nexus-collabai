import { useNavigate, useParams } from "react-router-dom";
import { Users } from "lucide-react";
import { useAcceptInvitation, useInvitation } from "@/hooks/useInvitation";
import { useCurrentUser } from "@/hooks/useAuth";
import { GoogleLoginButton } from "@/features/auth/GoogleLoginButton";
import { Spinner } from "@/components/ui/Spinner";
import { Workspace } from "@/types";
import { Starfield } from "@/components/layout/Starfield";

export function InvitePage() {
  const { token } = useParams();
  const { data: invitation, isLoading, isError } = useInvitation(token);
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const acceptInvitation = useAcceptInvitation(token as string);
  const navigate = useNavigate();

  if (isLoading || userLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Starfield />
        <Spinner />
      </div>
    );
  }

  if (isError || !invitation) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <Starfield />
        <div className="panel max-w-sm p-8 text-center">
          <p className="font-display text-lg text-ink-100">This invitation isn't valid</p>
          <p className="mt-2 text-sm text-ink-400">It may have expired or already been used.</p>
        </div>
      </div>
    );
  }

  const workspaceName =
    typeof invitation.workspaceId === "object" ? invitation.workspaceId.name : "this workspace";

  const handleAccept = async () => {
    const workspace = (await acceptInvitation.mutateAsync()) as Workspace;
    navigate(`/workspace/${workspace._id}`);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <Starfield />
      <div className="panel w-full max-w-sm p-8 text-center">
        <Users className="mx-auto mb-3 h-8 w-8 text-signal-soft" />
        <p className="font-display text-lg text-ink-100">Join {workspaceName}</p>
        <p className="mt-2 text-sm text-ink-400">
          You've been invited as a{invitation.role === "admin" ? "n" : ""} {invitation.role}.
        </p>

        <div className="mt-6">
          {user ? (
            <button className="btn-primary w-full" onClick={handleAccept} disabled={acceptInvitation.isPending}>
              Accept invitation
            </button>
          ) : (
            <>
              <p className="mb-3 text-xs text-ink-500">Sign in first to accept.</p>
              <div className="flex justify-center">
                <GoogleLoginButton redirectTo={`/invite/${token}`} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
