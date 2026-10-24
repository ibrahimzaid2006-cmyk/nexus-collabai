import { useState } from "react";
import {
  Bookmark,
  Check,
  Download,
  Maximize2,
  Loader2,
} from "lucide-react";
import { downloadImage } from "@/utils/downloadImage";
import { useSaveImage } from "@/hooks/useSavedImages";
import { useAuthStore } from "@/store/authStore";
import { ImageViewerModal } from "./ImageViewerModal";

export interface GeneratedImageActionsProps {
  imageUrl: string;
  prompt: string;
  title?: string;
  workspaceId?: string | null;
  dimensions?: { width: number; height: number };
  format?: string;
  size?: number;
  createdAt?: string;
  imageId?: string;
  className?: string;
  compact?: boolean;
  onSavedChange?: (isSaved: boolean) => void;
}

export function GeneratedImageActions({
  imageUrl,
  prompt,
  title,
  workspaceId,
  dimensions = { width: 768, height: 768 },
  format = "png",
  size,
  createdAt,
  imageId,
  className = "",
  compact = false,
  onSavedChange,
}: GeneratedImageActionsProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(Boolean(imageId));
  const [downloading, setDownloading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const user = useAuthStore((s) => s.user);
  const saveMutation = useSaveImage();

  const handleSave = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isSaved || saveMutation.isPending) return;

    if (!user) {
      setFeedback("Sign in to save images");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    try {
      const res = await saveMutation.mutateAsync({
        imageUrl,
        prompt,
        title,
        workspaceId,
        source: "generator",
        dimensions,
        format,
      });

      setIsSaved(true);
      onSavedChange?.(true);
      setFeedback(res.alreadySaved ? "Already in Library" : "Saved to Library");
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      setFeedback(err.message || "Failed to save");
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  const handleDownload = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDownloading(true);
    setFeedback("Preparing download...");
    try {
      const res = await downloadImage({
        url: imageUrl,
        prompt,
        format,
      });

      if (res.success) {
        setFeedback("Downloaded!");
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback(res.error || "Download failed");
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch {
      setFeedback("Download error");
      setTimeout(() => setFeedback(null), 3000);
    } finally {
      setDownloading(false);
    }
  };

  const handleOpenViewer = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setViewerOpen(true);
  };

  return (
    <>
      <div className={`flex flex-col gap-1.5 ${className}`}>
        <div
          className={`flex items-center gap-1.5 flex-wrap ${
            compact ? "text-xs" : ""
          }`}
        >
          {/* Save to Library */}
          <button
            onClick={handleSave}
            disabled={isSaved || saveMutation.isPending}
            title={isSaved ? "Saved in Library" : "Save to Library"}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
              isSaved
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                : "bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-ink-200 hover:text-white hover:border-cyan-500/40"
            }`}
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-400" />
            ) : isSaved ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Bookmark className="h-3.5 w-3.5 text-cyan-400" />
            )}
            <span>{isSaved ? "Saved" : "Save to Library"}</span>
          </button>

          {/* Download Image */}
          <button
            onClick={handleDownload}
            disabled={downloading}
            title="Download image file"
            className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-2.5 py-1.5 text-xs font-medium text-ink-200 hover:text-white hover:border-purple-500/40 transition-all"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-400" />
            ) : (
              <Download className="h-3.5 w-3.5 text-purple-400" />
            )}
            <span>{downloading ? "Downloading..." : "Download"}</span>
          </button>

          {/* View Full Size */}
          <button
            onClick={handleOpenViewer}
            title="View full resolution image"
            className="flex items-center gap-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-2.5 py-1.5 text-xs font-medium text-ink-200 hover:text-white hover:border-white/20 transition-all"
          >
            <Maximize2 className="h-3.5 w-3.5 text-ink-400" />
            <span>Full Size</span>
          </button>
        </div>

        {/* Feedback pill */}
        {feedback && (
          <div className="text-[11px] text-nebula-300 animate-fade-in pl-0.5">
            {feedback}
          </div>
        )}
      </div>

      {/* ImageViewerModal */}
      <ImageViewerModal
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        imageUrl={imageUrl}
        prompt={prompt}
        title={title}
        dimensions={dimensions}
        format={format}
        size={size}
        createdAt={createdAt}
        imageId={imageId}
        workspaceId={workspaceId}
        isSaved={isSaved}
      />
    </>
  );
}

