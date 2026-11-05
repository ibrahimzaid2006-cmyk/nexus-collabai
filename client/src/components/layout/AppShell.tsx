import { Outlet, useLocation } from "react-router-dom";
import { Starfield } from "@/components/layout/Starfield";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { Toaster } from "@/components/ui/Toast";
import { useUIStore } from "@/store/uiStore";

export function AppShell() {
  const location = useLocation();
  const isTools = location.pathname.startsWith("/tools");

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#080b11]">
      <Starfield />
      <TopBar />
      <div className="flex min-w-0 flex-1 overflow-hidden relative">
        {!isTools && <Sidebar />}
        <main className="flex min-w-0 flex-1 overflow-hidden relative transition-all duration-300 ease-in-out">
          <Outlet />
        </main>
      </div>
      <Toaster />
    </div>
  );
}
