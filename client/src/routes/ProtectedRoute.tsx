import { Navigate, Outlet } from "react-router-dom";
import { useCurrentUser } from "@/hooks/useAuth";
import { useAuthStore } from "@/store/authStore";
import { Spinner } from "@/components/ui/Spinner";

export function ProtectedRoute() {
  const { data: user, isLoading, isError } = useCurrentUser();
  const authStatus = useAuthStore((s) => s.status);

  if (isLoading || authStatus === "loading") {
    return (
      <div className="flex h-screen items-center justify-center bg-ink-950">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (isError || !user || authStatus === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
