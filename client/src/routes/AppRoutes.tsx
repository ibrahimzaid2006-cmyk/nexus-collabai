import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/ui/Spinner";

const LandingPage = lazy(() => import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const GuestPage = lazy(() => import("@/pages/GuestPage").then((m) => ({ default: m.GuestPage })));
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const WorkspacePage = lazy(() => import("@/pages/WorkspacePage").then((m) => ({ default: m.WorkspacePage })));
const ChatPage = lazy(() => import("@/pages/ChatPage").then((m) => ({ default: m.ChatPage })));
const SearchPage = lazy(() => import("@/pages/SearchPage").then((m) => ({ default: m.SearchPage })));
const LibraryPage = lazy(() => import("@/pages/LibraryPage").then((m) => ({ default: m.LibraryPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const InvitePage = lazy(() => import("@/pages/InvitePage").then((m) => ({ default: m.InvitePage })));
const ToolsStudioPage = lazy(() => import("@/pages/ToolsStudioPage").then((m) => ({ default: m.ToolsStudioPage })));

function RouteFallback() {
  return (
    <div className="flex flex-1 h-full w-full items-center justify-center p-8 bg-[#080b11] animate-fade-in">
      <Spinner className="h-8 w-8 text-cyan-400" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/guest" element={<GuestPage />} />
        <Route path="/invite/:token" element={<InvitePage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/tools" element={<ToolsStudioPage />} />
            <Route path="/workspace/:workspaceId" element={<WorkspacePage />} />
            <Route path="/workspace/:workspaceId/team-chat" element={<WorkspacePage />} />
            <Route path="/workspace/:workspaceId/team" element={<WorkspacePage />} />
            <Route path="/workspace/:workspaceId/tools" element={<ToolsStudioPage />} />
            <Route path="/workspace/:workspaceId/tools/:chatId" element={<ToolsStudioPage />} />
            <Route path="/workspace/:workspaceId/search" element={<SearchPage />} />
            <Route path="/workspace/:workspaceId/library" element={<LibraryPage />} />
            <Route path="/workspace/:workspaceId/chat/:chatId" element={<ChatPage />} />
            <Route path="/workspace/:workspaceId/chat/:chatId/branch/:branchId" element={<ChatPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
