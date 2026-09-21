import { Outlet } from "react-router-dom";
import { Starfield } from "@/components/layout/Starfield";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { Toaster } from "@/components/ui/Toast";
import { useUIStore } from "@/store/uiStore";

export function AppShell() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Starfield />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="flex min-w-0 flex-1 overflow-hidden relative">
          <Outlet />
        </div>
      </div>
      <Toaster />
    </div>
  );
}
