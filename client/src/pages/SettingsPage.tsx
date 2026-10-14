import { useState, useEffect } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { useThemeStore } from "@/store/themeStore";
import { useUIStore } from "@/store/uiStore";
import { Avatar } from "@/components/ui/Avatar";
import { User } from "@/types";
import { User as UserIcon, Palette, Bell, Bot } from "lucide-react";
import { Toggle } from "@/components/ui/Toggle";

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const { mode: theme, setMode: setTheme } = useThemeStore();
  const addNotification = useUIStore((s) => s.addNotification);
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState("profile");
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [emailNotifs, setEmailNotifs] = useState(user?.preferences?.notifications?.email ?? true);
  const [inAppNotifs, setInAppNotifs] = useState(user?.preferences?.notifications?.inApp ?? true);
  const [defaultModel, setDefaultModel] = useState(user?.preferences?.defaultModel ?? "gemini-3.6-flash");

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
      addNotification(err?.response?.data?.message || err?.message || "Failed to update profile", "error");
    },
  });

  const updatePreferences = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch<{ user: User }>("/api/users/me/preferences", { 
        theme,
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
      addNotification(err?.response?.data?.message || err?.message || "Failed to save preferences", "error");
    },
  });

  if (!user) return null;

  return (
    <div className="flex flex-1 overflow-hidden">
      <aside className="w-56 shrink-0 border-r border-ink-800/70 bg-ink-950/20 p-4 backdrop-blur-xl flex flex-col gap-1">
        <h2 className="mb-4 text-xs font-medium uppercase tracking-wide text-ink-500 px-3">Settings</h2>
        
        <button 
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${activeTab === 'profile' ? 'bg-ink-800/50 text-ink-100' : 'text-ink-400 hover:bg-ink-900/50 hover:text-ink-200'}`}
          onClick={() => setActiveTab('profile')}
        >
          <UserIcon className="h-4 w-4" /> Profile
        </button>
        <button 
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${activeTab === 'appearance' ? 'bg-ink-800/50 text-ink-100' : 'text-ink-400 hover:bg-ink-900/50 hover:text-ink-200'}`}
          onClick={() => setActiveTab('appearance')}
        >
          <Palette className="h-4 w-4" /> Appearance
        </button>
        <button 
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${activeTab === 'notifications' ? 'bg-ink-800/50 text-ink-100' : 'text-ink-400 hover:bg-ink-900/50 hover:text-ink-200'}`}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell className="h-4 w-4" /> Notifications
        </button>
        <button 
          className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${activeTab === 'ai' ? 'bg-ink-800/50 text-ink-100' : 'text-ink-400 hover:bg-ink-900/50 hover:text-ink-200'}`}
          onClick={() => setActiveTab('ai')}
        >
          <Bot className="h-4 w-4" /> AI & Models
        </button>
      </aside>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-2xl">
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl text-ink-100 mb-1">Profile</h1>
                <p className="text-sm text-ink-400">Manage how you appear across workspaces.</p>
              </div>

              <div className="panel p-5">
                <div className="flex items-center gap-4 mb-6">
                  <Avatar name={user.name} src={user.profileImage} size={64} />
                  <div>
                    <p className="font-medium text-ink-100">{user.name}</p>
                    <p className="text-sm text-ink-500">{user.email}</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs text-ink-400">Display name</label>
                    <input className="input max-w-sm" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-ink-400">Bio</label>
                    <textarea className="input max-w-sm min-h-[80px]" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A little about yourself..." />
                  </div>
                  <div>
                    <button
                      className="btn-primary"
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

          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl text-ink-100 mb-1">Appearance</h1>
                <p className="text-sm text-ink-400">Customize the look and feel of Nexus CollabAI.</p>
              </div>

              <div className="panel p-5">
                <h3 className="text-sm font-medium text-ink-100 mb-4">Theme</h3>
                <div className="grid grid-cols-3 gap-4">
                  <button 
                    className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-colors ${theme === 'dark' ? 'border-branch bg-branch/5' : 'border-ink-800 bg-ink-900/50 hover:bg-ink-800/50'}`}
                    onClick={() => setTheme('dark')}
                  >
                    <div className="w-full h-20 rounded-md bg-ink-950 border border-ink-800 flex flex-col gap-2 p-2">
                      <div className="h-3 w-1/3 bg-ink-800 rounded-sm" />
                      <div className="h-full w-full bg-ink-900 rounded-sm" />
                    </div>
                    <span className="text-sm font-medium text-ink-100">Dark</span>
                  </button>
                  
                  <button 
                    className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-colors ${theme === 'light' ? 'border-branch bg-branch/5' : 'border-ink-800 bg-ink-900/50 hover:bg-ink-800/50'}`}
                    onClick={() => setTheme('light')}
                  >
                    <div className="w-full h-20 rounded-md bg-gray-100 border border-gray-200 flex flex-col gap-2 p-2">
                      <div className="h-3 w-1/3 bg-gray-300 rounded-sm" />
                      <div className="h-full w-full bg-white rounded-sm" />
                    </div>
                    <span className="text-sm font-medium text-ink-100">Light</span>
                  </button>
                  
                  <button 
                    className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-colors ${theme === 'system' ? 'border-branch bg-branch/5' : 'border-ink-800 bg-ink-900/50 hover:bg-ink-800/50'}`}
                    onClick={() => setTheme('system')}
                  >
                    <div className="w-full h-20 rounded-md bg-gradient-to-r from-ink-950 to-gray-100 border border-ink-800 flex flex-col gap-2 p-2">
                      <div className="h-3 w-1/3 bg-ink-500 rounded-sm" />
                      <div className="h-full w-full bg-ink-500/20 rounded-sm" />
                    </div>
                    <span className="text-sm font-medium text-ink-100">System</span>
                  </button>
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
                
                <div className="h-px bg-ink-800" />
                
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
                <h1 className="font-display text-xl text-ink-100 mb-1">AI & Models</h1>
                <p className="text-sm text-ink-400">Configure default models for AI generations.</p>
              </div>

              <div className="panel p-5">
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-ink-100">Default Model</label>
                    <p className="text-xs text-ink-500 mb-3">Choose the model that will be selected by default in new chats.</p>
                    <select 
                      className="input max-w-sm"
                      value={defaultModel}
                      onChange={e => setDefaultModel(e.target.value)}
                    >
                      <option value="gemini-3.6-flash">Gemini 3.6 Flash — fast & capable</option>
                      <option value="openai/gpt-oss-20b">GPT OSS 20B (Groq)</option>
                      {defaultModel !== "gemini-3.6-flash" && defaultModel !== "openai/gpt-oss-20b" && (
                        <option value={defaultModel}>{defaultModel}</option>
                      )}
                    </select>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
