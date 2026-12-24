import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { Avatar } from "@/components/ui/Avatar";
import { User } from "@/types";
import {
  User as UserIcon,
  Bell,
  Bot,
  Shield,
  Layers,
  CreditCard,
  Camera,
  Check,
} from "lucide-react";
import { Toggle } from "@/components/ui/Toggle";

export function SettingsPage() {
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab");
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const addNotification = useUIStore((s) => s.addNotification);
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState(queryTab && queryTab !== "appearance" ? queryTab : "ai");
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [emailNotifs, setEmailNotifs] = useState(user?.preferences?.notifications?.email ?? true);
  const [inAppNotifs, setInAppNotifs] = useState(user?.preferences?.notifications?.inApp ?? true);
  const [defaultModel, setDefaultModel] = useState(user?.preferences?.defaultModel ?? "gemini-3.6-flash");

  // Tool Toggles state matching Reference 2
  const [toolSandbox, setToolSandbox] = useState(true);
  const [toolWebSearch, setToolWebSearch] = useState(true);
  const [toolRefiner, setToolRefiner] = useState(true);
  const [toolHealth, setToolHealth] = useState(true);

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
      setBio(user.bio ?? "");
      setEmailNotifs(user.preferences?.notifications?.email ?? true);
      setInAppNotifs(user.preferences?.notifications?.inApp ?? true);
      if (user.preferences?.defaultModel) {
        setDefaultModel(user.preferences.defaultModel);
      }
    }
  }, [user]);

  const updateProfile = useMutation({
    mutationFn: async (payload: { name: string; bio: string }) => {
      const { data } = await api.patch<{ user: User }>("/api/users/me", payload);
      return data.user;
    },
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      addNotification("Profile updated successfully", "success");
    },
    onError: (err: any) => {
      addNotification(err?.message || "Failed to update profile", "error");
    },
  });

  const updatePreferences = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch<{ user: User }>("/api/users/me/preferences", { 
        theme: user?.preferences?.theme ?? "dark",
        notifications: {
          email: emailNotifs,
          inApp: inAppNotifs,
        },
        defaultModel
      });
      return data.user;
    },
    onSuccess: (updated) => {
      if (updated) {
        setUser(updated);
      }
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      addNotification("Preferences saved successfully", "success");
    },
    onError: (err: any) => {
      addNotification(err?.message || "Failed to save preferences", "error");
    },
  });

  if (!user) return null;

  const tabs = [
    { id: "profile", label: "Profile", icon: UserIcon },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy & Security", icon: Shield },
    { id: "ai", label: "AI & Models", icon: Bot },
    { id: "integrations", label: "Integrations", icon: Layers },
    { id: "billing", label: "Billing & Plans", icon: CreditCard },
  ];

  return (
    <div className="flex flex-col md:flex-row flex-1 overflow-hidden bg-[#070a0f]">
      {/* Settings Navigation Sidebar */}
      <aside className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#090d14]/80 p-2 sm:p-4 backdrop-blur-xl flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto no-scrollbar">
        <h2 className="hidden md:block mb-3 text-[11px] font-semibold uppercase tracking-wider text-ink-500 px-3">
          Account & App Settings
        </h2>
        
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all text-left whitespace-nowrap shrink-0 outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                isActive
                  ? "bg-purple-950/40 text-white border border-purple-500/80 shadow-[0_0_15px_rgba(168,85,247,0.3)] font-semibold"
                  : "text-ink-400 hover:bg-white/[0.04] hover:text-ink-200 border border-transparent"
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon className={`h-4 w-4 shrink-0 transition-colors ${isActive ? "text-purple-400" : "text-ink-400"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Settings Panel */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div key={activeTab} className="max-w-2xl animate-fade-in">
          {activeTab === "profile" && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight mb-1">
                  Profile Settings
                </h1>
                <p className="text-xs text-ink-400">
                  Manage your personal information, profile identity, and role across workspaces.
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-6 space-y-6 shadow-xl backdrop-blur-xl">
                {/* Avatar and Change Photo */}
                <div className="flex items-center gap-5 pb-6 border-b border-white/[0.06]">
                  <div className="relative group">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white font-bold text-2xl shadow-lg ring-2 ring-white/[0.1]">
                      {user.name ? user.name.charAt(0).toUpperCase() : "M"}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm">{user.name || "User"}</h3>
                    <p className="text-xs text-ink-400 mt-0.5">{user.email}</p>
                    <button
                      onClick={() => addNotification("Profile photo is synced with your Google account.", "info")}
                      className="mt-2.5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.08] text-xs font-medium text-ink-200 transition-all cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Change Photo</span>
                    </button>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-300">Full Name</label>
                    <input
                      className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-300">Email Address</label>
                    <div className="flex items-center gap-2">
                      <input
                        className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.06] bg-[#090d14]/60 text-xs text-ink-400 cursor-not-allowed"
                        value={user.email}
                        disabled
                      />
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg">
                        Verified
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink-300">Bio & Role</label>
                    <textarea
                      className="w-full px-3.5 py-2.5 rounded-xl border border-white/[0.08] bg-[#090d14] text-xs text-white placeholder-ink-500 focus:outline-none focus:border-cyan-500/50 transition-colors min-h-[90px]"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="e.g. Full-stack engineer working on Nexus AI pair programming..."
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] transition-all cursor-pointer disabled:opacity-50"
                      onClick={() => updateProfile.mutate({ name: name.trim(), bio: bio.trim() })}
                      disabled={
                        !name.trim() ||
                        (name.trim() === (user.name ?? "").trim() && bio.trim() === (user.bio ?? "").trim()) ||
                        updateProfile.isPending
                      }
                    >
                      {updateProfile.isPending ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl text-ink-100 mb-1">Notifications</h1>
                <p className="text-sm text-ink-400">Control how and when you want to be notified.</p>
              </div>

              <div className="panel p-5 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-ink-100">Email Notifications</h3>
                    <p className="text-xs text-ink-500 mt-1">Receive email digests and important mentions.</p>
                  </div>
                  <Toggle checked={emailNotifs} onChange={setEmailNotifs} />
                </div>
                
                <div className="h-px bg-white/[0.06]" />
                
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-ink-100">In-App Notifications</h3>
                    <p className="text-xs text-ink-500 mt-1">Show alerts for messages while using the app.</p>
                  </div>
                  <Toggle checked={inAppNotifs} onChange={setInAppNotifs} />
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    className="btn-primary"
                    onClick={() => updatePreferences.mutate()}
                    disabled={updatePreferences.isPending}
                  >
                    {updatePreferences.isPending ? "Saving..." : "Save Preferences"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight mb-1">
                  AI & Models Configuration
                </h1>
                <p className="text-xs text-ink-400">
                  Configure default AI models, generation temperature, and tool sandboxes for your workspace.
                </p>
              </div>

              <div className="space-y-5">
                {/* Model Selection section matching Reference 3 */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Model Selection</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Gemini 3.6 Flash Card */}
                    <div
                      onClick={() => setDefaultModel("gemini-3.6-flash")}
                      className={`relative p-4 rounded-2xl border transition-all cursor-pointer ${
                        defaultModel === "gemini-3.6-flash"
                          ? "border-purple-500/80 bg-[#121626] shadow-[0_0_20px_rgba(168,85,247,0.25)]"
                          : "border-white/[0.08] bg-[#0c1017]/90 hover:bg-[#0c1017] hover:border-white/[0.15]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">Gemini 3.6 Flash</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                            Google AI
                          </span>
                        </div>
                        {defaultModel === "gemini-3.6-flash" && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-purple-500 text-white shadow-sm">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-ink-300 leading-relaxed mb-4">
                        Fast, intelligent multimodal reasoning with 1M context window.
                      </p>
                      <div className="flex justify-end">
                        <span className="flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                          <span>Primary</span>
                        </span>
                      </div>
                    </div>

                    {/* GPT OSS 20B Card */}
                    <div
                      onClick={() => setDefaultModel("openai/gpt-oss-20b")}
                      className={`relative p-4 rounded-2xl border transition-all cursor-pointer ${
                        defaultModel === "openai/gpt-oss-20b"
                          ? "border-purple-500/80 bg-[#121626] shadow-[0_0_20px_rgba(168,85,247,0.25)]"
                          : "border-white/[0.08] bg-[#0c1017]/90 hover:bg-[#0c1017] hover:border-white/[0.15]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">GPT OSS 20B</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                            Groq
                          </span>
                        </div>
                        {defaultModel === "openai/gpt-oss-20b" && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-purple-500 text-white shadow-sm">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-ink-300 leading-relaxed mb-4">
                        Ultra-fast open-weights model hosted on high-throughput Groq LPUs.
                      </p>
                      <div className="flex justify-end">
                        <span className="flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                          <span>Fast Fallback</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tool Toggles */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Tool Toggles</h3>
                    <span className="text-[10px] text-ink-500">Preview only (not persisted)</span>
                  </div>
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-5 space-y-4 shadow-xl backdrop-blur-xl">
                    <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.04]">
                      <div>
                        <h4 className="text-xs font-semibold text-white">Code Interpreter & Sandbox</h4>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          Execute Python, TypeScript, and JavaScript in an isolated runner
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setToolSandbox(!toolSandbox)}
                        className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          toolSandbox ? "bg-emerald-500" : "bg-white/[0.12]"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center text-[9px] font-bold ${
                            toolSandbox ? "translate-x-6 text-emerald-600" : "translate-x-0 text-ink-500"
                          }`}
                        >
                          {toolSandbox ? "ON" : ""}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.04]">
                      <div>
                        <h4 className="text-xs font-semibold text-white">Web Search Grounding</h4>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          Retrieve live real-time factual information via Google Search
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setToolWebSearch(!toolWebSearch)}
                        className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          toolWebSearch ? "bg-emerald-500" : "bg-white/[0.12]"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center text-[9px] font-bold ${
                            toolWebSearch ? "translate-x-6 text-emerald-600" : "translate-x-0 text-ink-500"
                          }`}
                        >
                          {toolWebSearch ? "ON" : ""}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.04]">
                      <div>
                        <h4 className="text-xs font-semibold text-white">AI Prompt Refiner</h4>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          Automatically optimize prompts before dispatch
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setToolRefiner(!toolRefiner)}
                        className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          toolRefiner ? "bg-emerald-500" : "bg-white/[0.12]"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center text-[9px] font-bold ${
                            toolRefiner ? "translate-x-6 text-emerald-600" : "translate-x-0 text-ink-500"
                          }`}
                        >
                          {toolRefiner ? "ON" : ""}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-semibold text-white">Conversation Health Diagnostics</h4>
                        <p className="text-[11px] text-ink-400 mt-0.5">
                          Track token consumption and branch lineage efficiency
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setToolHealth(!toolHealth)}
                        className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          toolHealth ? "bg-emerald-500" : "bg-white/[0.12]"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center text-[9px] font-bold ${
                            toolHealth ? "translate-x-6 text-emerald-600" : "translate-x-0 text-ink-500"
                          }`}
                        >
                          {toolHealth ? "ON" : ""}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Save Changes Button matching Reference 3 */}
                <div className="pt-2 flex justify-end">
                  <button
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_20px_rgba(99,102,241,0.4)] transition-all cursor-pointer disabled:opacity-50"
                    onClick={() => updatePreferences.mutate()}
                    disabled={updatePreferences.isPending}
                  >
                    {updatePreferences.isPending ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight mb-1">
                  Privacy & Security
                </h1>
                <p className="text-xs text-ink-400">Manage security settings, encryption, and active sessions.</p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-6 space-y-6 shadow-xl backdrop-blur-xl">
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
                  <div>
                    <h3 className="text-xs font-semibold text-white">OAuth Authentication</h3>
                    <p className="text-[11px] text-ink-400 mt-0.5">Signed in securely via Google Single Sign-On.</p>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                    Active
                  </span>
                </div>

                <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
                  <div>
                    <h3 className="text-xs font-semibold text-white">End-to-End Workspace Isolation</h3>
                    <p className="text-[11px] text-ink-400 mt-0.5">Each collaborative workspace has strictly partitioned memory and branch trees.</p>
                  </div>
                  <span className="text-[10px] font-semibold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">
                    Enforced
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-white">Code Execution Runner</h3>
                    <p className="text-[11px] text-ink-400 mt-0.5">Runs Python, TypeScript, and JavaScript in a subprocess with a 3s timeout and stripped environment.</p>
                  </div>
                  <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">
                    Subprocess
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "integrations" && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight mb-1">
                  Integrations & Services
                </h1>
                <p className="text-xs text-ink-400">Connected developer tooling and external AI services.</p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="flex items-center justify-between p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/90">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-white">Google Gemini 3.6 Flash</h4>
                      <p className="text-[11px] text-ink-400">Primary multimodal model for chat, reasoning, and web grounding (image generation uses Cloudflare FLUX.1-schnell).</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                    Connected
                  </span>
                </div>

                <div className="flex items-center justify-between p-4 rounded-xl border border-white/[0.08] bg-[#0c1017]/90">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-cyan-500/10 text-cyan-400">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-white">Groq GPT OSS 20B</h4>
                      <p className="text-[11px] text-ink-400">Ultra low-latency inference engine for fast code completions.</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                    Connected
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "billing" && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight mb-1">
                  Billing & Quotas
                </h1>
                <p className="text-xs text-ink-400">Manage your subscription, team seats, and compute usage.</p>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 p-6 space-y-5 shadow-xl backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 rounded-full">
                      Provider Quotas
                    </span>
                    <h3 className="text-base font-bold text-white mt-2">API-Key Managed Access</h3>
                    <p className="text-xs text-ink-400 mt-0.5">
                      Usage limits and quotas are enforced directly by your configured AI providers (Gemini &amp; Groq). Live billing metering is not enabled in this deployment.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-white/[0.06] bg-[#080b11]/80 space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-ink-400">Monthly AI Compute Quota</span>
                    <span className="text-ink-300">Managed by provider</span>
                  </div>
                  <p className="text-[11px] text-ink-500">
                    Check your Gemini AI Studio or Groq Console dashboard for exact remaining request and token quotas.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
