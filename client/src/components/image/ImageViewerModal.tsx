import { useState, useEffect } from "react";
import {
  X,
  Download,
  Bookmark,
  Check,
  Copy,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Calendar,
  Layers,
  Trash2,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { downloadImage } from "@/utils/downloadImage";
import { useSaveImage } from "@/hooks/useSavedImages";
import { useAuthStore } from "@/store/authStore";

interface ImageViewerModalProps {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  prompt?: string;
  title?: string;
  dimensions?: { width: number; height: number };
  format?: string;
  size?: number;
  createdAt?: string;
  imageId?: string;
  workspaceId?: string | null;
  onDelete?: () => void;
  isSaved?: boolean;
}

export function ImageViewerModal({
  open,
  onClose,
  imageUrl,
  prompt = "AI Generated Image",
  title,
  dimensions = { width: 768, height: 768 },
  format = "png",
  size,
  createdAt,
  imageId,
  workspaceId,
  onDelete,
  isSaved: initialSaved = false,
}: ImageViewerModalProps) {
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(initialSaved);
  const [downloading, setDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [imgLoadError, setImgLoadError] = useState(false);

  const user = useAuthStore((s) => s.user);
  const saveMutation = useSaveImage();

  useEffect(() => {
    setIsSaved(initialSaved || Boolean(imageId));
    setZoom(1);
    setStatusMessage(null);
    setImgLoadError(false);
  }, [initialSaved, imageId, imageUrl, open]);

  // Handle ESC key to close
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMessage("Could not copy prompt to clipboard");
    }
  };

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleResetZoom = () => setZoom(1);

  const handleDownload = async () => {
    setDownloading(true);
    setStatusMessage("Downloading...");
    try {
      const res = await downloadImage({
        url: imageUrl,
        prompt,
        format,
      });
      if (res.success) {
        setStatusMessage("Downloaded successfully!");
        setTimeout(() => setStatusMessage(null), 3000);
      } else {
        setStatusMessage(res.error || "Download failed");
      }
    } catch {
      setStatusMessage("Failed to download image");
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (isSaved || saveMutation.isPending) return;
    if (!user) {
      setStatusMessage("Sign in required to save images");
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
      setStatusMessage(res.alreadySaved ? "Already in your Library" : "Saved to your Library!");
      setTimeout(() => setStatusMessage(null), 3500);
    } catch (err: any) {
      setStatusMessage(err.message || "Failed to save image");
    }
  };

  const formattedDate = createdAt
    ? new Date(createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : new Date().toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });

  const formattedSize = size
    ? size > 1024 * 1024
      ? `${(size / (1024 * 1024)).toFixed(1)} MB`
      : `${(size / 1024).toFixed(0)} KB`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative flex flex-col max-h-[92vh] w-full max-w-5xl rounded-2xl border border-white/[0.08] bg-[#0c1017] shadow-2xl overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5 bg-[#0c1017]/90 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-nebula-500/20 text-nebula-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-medium text-ink-100">
                {title || (prompt.length > 50 ? `${prompt.slice(0, 48)}...` : prompt)}
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-ink-400">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> {formattedDate}
                </span>
                <span>•</span>
                <span className="uppercase font-mono text-[10px] bg-ink-800 px-1.5 py-0.5 rounded text-ink-300">
                  {format}
                </span>
                {dimensions && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[10px] text-ink-400">
                      {dimensions.width} × {dimensions.height}
                    </span>
                  </>
                )}
                {formattedSize && (
                  <>
                    <span>•</span>
                    <span className="text-ink-400">{formattedSize}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Direct Link in New Tab */}
            <a
              href={imageUrl}
              target="_blank"
              rel="noreferrer"
              title="Open direct image link in new tab"
              className="p-1.5 rounded-lg text-ink-400 hover:text-ink-100 hover:bg-ink-800/60 transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
            </a>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-400 hover:text-ink-100 hover:bg-ink-800/60 transition-colors"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Center Image Viewport */}
        <div className="relative flex-1 min-h-[320px] max-h-[58vh] overflow-hidden bg-black/60 flex items-center justify-center p-4">
          <div
            className="transition-transform duration-150 ease-out flex items-center justify-center max-h-full max-w-full"
            style={{ transform: `scale(${zoom})` }}
          >
            {imgLoadError ? (
              <div className="flex flex-col items-center justify-center gap-2 text-ink-400 p-8 text-center">
                <span className="text-sm font-medium text-ink-200">Unable to load image preview</span>
                <span className="text-xs text-ink-500">The image source may be unavailable or expired.</span>
              </div>
            ) : (
              <img
                src={imageUrl}
                alt={prompt}
                className="max-h-[54vh] max-w-full object-contain rounded-lg shadow-2xl"
                style={{ maxHeight: zoom > 1 ? "none" : "54vh" }}
                onError={() => setImgLoadError(true)}
              />
            )}
          </div>

          {/* Floating Zoom Controls */}
          <div className="absolute bottom-4 right-4 flex items-center gap-1 rounded-xl bg-[#0c1017]/90 border border-white/[0.08] p-1 shadow-lg backdrop-blur-md">
            <button
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              title="Zoom out"
              className="p-1.5 rounded-lg text-ink-300 hover:text-white hover:bg-ink-800 disabled:opacity-40 transition-colors"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs text-ink-300 select-none">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              disabled={zoom >= 3}
              title="Zoom in"
              className="p-1.5 rounded-lg text-ink-300 hover:text-white hover:bg-ink-800 disabled:opacity-40 transition-colors"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            {zoom !== 1 && (
              <button
                onClick={handleResetZoom}
                title="Reset zoom"
                className="p-1.5 rounded-lg text-signal-400 hover:text-signal-300 hover:bg-ink-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Status Toast Notification */}
        {statusMessage && (
          <div className="px-5 py-2 bg-nebula-950/60 border-t border-nebula-800/50 flex items-center justify-between text-xs text-nebula-300 animate-fade-in">
            <span>{statusMessage}</span>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-nebula-400 hover:text-white ml-2 text-xs"
            >
              ×
            </button>
          </div>
        )}

        {/* Bottom Details & Actions Footer */}
        <div className="border-t border-white/[0.08] bg-[#0c1017] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
          {/* Prompt description */}
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                Generation Prompt
              </span>
              <button
                onClick={handleCopyPrompt}
                className="flex items-center gap-1 text-[11px] text-ink-400 hover:text-nebula-300 transition-colors"
                title="Copy prompt text"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs sm:text-sm text-ink-200 line-clamp-2 select-text font-serif italic leading-relaxed">
              "{prompt}"
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-stretch sm:self-auto justify-end">
            {/* Delete button (when rendered from library) */}
            {onDelete && (
              <button
                onClick={onDelete}
                className="btn-ghost text-red-400 hover:bg-red-500/10 hover:text-red-300 text-xs px-3 py-2 flex items-center gap-1.5"
                title="Delete from Library"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
            )}

            {/* Save to Library Button */}
            <button
              onClick={handleSaveToLibrary}
              disabled={isSaved || saveMutation.isPending}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                isSaved
                  ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 cursor-default"
                  : "bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-ink-100 hover:border-cyan-500/40"
              }`}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin text-nebula-400" />
              ) : isSaved ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Bookmark className="h-4 w-4 text-signal-400" />
              )}
              <span>{isSaved ? "Saved to Library" : "Save to Library"}</span>
            </button>

            {/* Download Image Button */}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="btn-primary flex items-center gap-2 text-xs px-4 py-2"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{downloading ? "Downloading..." : "Download Image"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

