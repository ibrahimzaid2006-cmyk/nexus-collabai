import { useState } from "react";
import { Download, Bookmark, Check, Maximize2, Loader2 } from "lucide-react";
import { downloadImage } from "@/utils/downloadImage";
import { useSaveImage } from "@/hooks/useSavedImages";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { ImageViewerModal } from "./ImageViewerModal";

interface ChatImageAttachmentProps {
  url: string;
  alt?: string;
  prompt?: string;
  workspaceId?: string | null;
  size?: number;
  className?: string;
}

export function ChatImageAttachment({
  url,
  alt = "Image attachment",
  prompt,
  workspaceId,
  size,
  className = "",
}: ChatImageAttachmentProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const user = useAuthStore((s) => s.user);
  const addNotification = useUIStore((s) => s.addNotification);
  const saveMutation = useSaveImage();

  const effectivePrompt = prompt || alt || "Nexus Image";

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved || saveMutation.isPending) return;
    if (!user) return;

    try {
      await saveMutation.mutateAsync({
        imageUrl: url,
        prompt: effectivePrompt,
        workspaceId,
        source: "chat",
        size,
      });
      setIsSaved(true);
    } catch (err: any) {
      console.error("Failed to save image from chat:", err);
      addNotification(err?.message || "Failed to save image to Library", "error");
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloading(true);
    try {
      await downloadImage({
        url,
        prompt: effectivePrompt,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div
        onClick={() => setModalOpen(true)}
        className={`group/img relative cursor-pointer overflow-hidden rounded-xl border border-white/[0.08] bg-[#070a0f] transition-all hover:border-cyan-500/40 hover:shadow-[0_0_15px_rgba(6,182,212,0.2)] ${className}`}
      >
        <img
          src={url}
          alt={alt}
          className="h-36 w-36 sm:h-44 sm:w-44 object-cover transition-transform duration-300 group-hover/img:scale-105"
        />

        {/* Hover Overlay with Action Buttons */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 transition-opacity duration-200 group-hover/img:opacity-100 flex flex-col justify-between p-2">
          <div className="flex justify-end">
            <span className="p-1 rounded-md bg-black/60 text-white/90 backdrop-blur-sm">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="flex items-center gap-1.5 justify-end">
            {/* Save Button */}
            {user && (
              <button
                onClick={handleSave}
                disabled={isSaved || saveMutation.isPending}
                title={isSaved ? "Saved to Library" : "Save to Library"}
                className={`p-1.5 rounded-lg text-xs transition-colors backdrop-blur-sm ${
                  isSaved
                    ? "bg-emerald-500/30 text-emerald-300"
                    : "bg-black/60 text-ink-200 hover:text-white hover:bg-black/80"
                }`}
              >
                {saveMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isSaved ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {/* Download Button */}
            <button
              onClick={handleDownload}
              disabled={downloading}
              title="Download image"
              className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-ink-200 hover:text-white text-xs transition-colors backdrop-blur-sm"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      <ImageViewerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        imageUrl={url}
        prompt={effectivePrompt}
        workspaceId={workspaceId}
        size={size}
        isSaved={isSaved}
      />
    </>
  );
}

