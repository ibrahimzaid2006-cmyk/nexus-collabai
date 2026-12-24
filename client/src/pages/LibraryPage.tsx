import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  FolderOpen,
  Image as ImageIcon,
  Sparkles,
  Search,
  Download,
  Trash2,
  Maximize2,
  Copy,
  Check,
  Calendar,
  Layers,
  Plus,
  Loader2,
  Paperclip,
} from "lucide-react";
import { useSavedImages, useDeleteSavedImage } from "@/hooks/useSavedImages";
import { useLibrary } from "@/hooks/useLibrary";
import { useWorkspaces } from "@/hooks/useWorkspaces";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ImageViewerModal } from "@/components/image/ImageViewerModal";
import { GeneratedImageActions } from "@/components/image/GeneratedImageActions";
import { Modal } from "@/components/ui/Modal";
import { downloadImage } from "@/utils/downloadImage";
import { api } from "@/services/api";
import { SavedImage } from "@/types";
import { getFileCategory } from "@/components/chat/FileAttachmentCard";

function timeAgo(iso: string) {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days <= 0) return "Today";
    if (days === 1) return "1 day ago";
    if (days < 30) return `${days} days ago`;
    const months = Math.floor(days / 30);
    return months === 1 ? "1 month ago" : `${months} months ago`;
  } catch {
    return "";
  }
}

function formatSize(bytes?: number) {
  if (!bytes) return "";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function LibraryPage() {
  const { workspaceId: paramWorkspaceId } = useParams();
  const { data: workspaces } = useWorkspaces();
  const personalWorkspace = workspaces?.find((w) => w.type === "personal") || workspaces?.[0];
  const workspaceId = paramWorkspaceId || personalWorkspace?._id;

  // Tab State: "saved-images" (default) or "attachments"
  const [activeTab, setActiveTab] = useState<"saved-images" | "attachments">("saved-images");
  const [searchQuery, setSearchQuery] = useState("");

  // Data Hooks
  const {
    data: savedData,
    isLoading: isSavedLoading,
    refetch: refetchSaved,
  } = useSavedImages({
    workspaceId: workspaceId || undefined,
    search: searchQuery,
  });

  const { data: attachmentFiles, isLoading: isAttachmentsLoading } = useLibrary(workspaceId);

  // Selected Image for Full View Modal
  const [selectedImage, setSelectedImage] = useState<SavedImage | null>(null);

  // Delete Confirmation State
  const [imageToDelete, setImageToDelete] = useState<SavedImage | null>(null);
  const deleteMutation = useDeleteSavedImage();

  // In-Library Image Generator Modal
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [genPrompt, setGenPrompt] = useState("");
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedResult, setGeneratedResult] = useState<string | null>(null);

  // Feedback notifications
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(new Set());

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopyPrompt = async (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      showToast("Prompt copied to clipboard");
    } catch {
      showToast("Could not copy prompt to clipboard");
    }
  };

  const handleDownload = async (e: React.MouseEvent, img: SavedImage) => {
    e.stopPropagation();
    showToast("Starting download...");
    const res = await downloadImage({
      url: img.url,
      prompt: img.prompt,
      format: img.format,
    });
    if (res.success) {
      showToast("Download completed");
    } else {
      showToast(res.error || "Download failed");
    }
  };

  const confirmDelete = async () => {
    if (!imageToDelete) return;
    try {
      await deleteMutation.mutateAsync(imageToDelete._id);
      showToast("Image removed from library");
      if (selectedImage?._id === imageToDelete._id) {
        setSelectedImage(null);
      }
    } catch (err: any) {
      showToast(err.message || "Failed to delete image");
    } finally {
      setImageToDelete(null);
    }
  };

  const handleGenerateInLibrary = async () => {
    if (!genPrompt.trim()) return;
    setGenLoading(true);
    setGenError(null);
    try {
      const { data } = await api.post<{ imageUrl: string }>("/api/ai/generate-image", {
        prompt: genPrompt.trim(),
      });
      setGeneratedResult(data.imageUrl);
      refetchSaved();
    } catch (err: any) {
      setGenError(err?.message || "Failed to generate image");
    } finally {
      setGenLoading(false);
    }
  };

  const savedImages = savedData?.images || [];
  const totalSavedCount = savedData?.totalCount || 0;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-400 shadow-[0_0_12px_rgba(99,102,241,0.25)]">
                <FolderOpen className="h-5 w-5" />
              </div>
              <h1 className="font-display text-2xl font-semibold text-ink-100">Library</h1>
            </div>
            <p className="mt-1 text-sm text-ink-400">
              Your saved AI-generated creations and workspace chat media in one organized place.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setGeneratedResult(null);
                setGenError(null);
                setShowGeneratorModal(true);
              }}
              className="btn-primary flex items-center gap-2 text-xs py-2 px-3.5"
            >
              <Sparkles className="h-4 w-4" />
              <span>Generate Image</span>
            </button>
          </div>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#0c1017] border border-cyan-500/40 px-4 py-2.5 text-xs text-cyan-200 shadow-xl backdrop-blur-md animate-slide-up flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Tabs & Search Controls */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          {/* Sub-navigation Tabs */}
          <div className="flex items-center gap-2 p-1 bg-[#0c1017] rounded-xl border border-white/[0.08]">
            <button
              onClick={() => setActiveTab("saved-images")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                activeTab === "saved-images"
                  ? "bg-white/[0.08] text-white shadow-sm border border-white/[0.12]"
                  : "text-ink-400 hover:text-ink-200"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 text-purple-400" />
              <span>Generated Images</span>
              {totalSavedCount > 0 && (
                <span className="ml-1 rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                  {totalSavedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("attachments")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                activeTab === "attachments"
                  ? "bg-white/[0.08] text-white shadow-sm border border-white/[0.12]"
                  : "text-ink-400 hover:text-ink-200"
              }`}
            >
              <Paperclip className="h-3.5 w-3.5 text-cyan-400" />
              <span>Chat Attachments</span>
              {attachmentFiles && attachmentFiles.length > 0 && (
                <span className="ml-1 rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                  {attachmentFiles.length}
                </span>
              )}
            </button>
          </div>

          {/* Search Bar (for Generated Images) */}
          {activeTab === "saved-images" && (
            <div className="relative max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-500" />
              <input
                type="text"
                placeholder="Search by prompt or title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input !py-1.5 !pl-9 !text-xs w-full"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: GENERATED IMAGES (PRIMARY MVP FEATURE) */}
        {activeTab === "saved-images" && (
          <div className="mt-6 animate-fade-in">
            {isSavedLoading ? (
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="aspect-square rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : savedImages.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-white/[0.12] p-12 text-center bg-[#0c1017]/40">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-nebula-500/10 text-nebula-400 mb-3">
                  <ImageIcon className="h-6 w-6" />
                </div>
                <h3 className="font-display text-base text-ink-100 font-medium">
                  {searchQuery ? "No matching saved images" : "No generated images saved yet"}
                </h3>
                <p className="mt-1 text-xs text-ink-400 max-w-md mx-auto">
                  {searchQuery
                    ? `No images found matching "${searchQuery}". Try a different keyword.`
                    : "When you generate images with AI, click 'Save to Library' to keep them here forever across your devices."}
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  {searchQuery ? (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="btn-secondary text-xs px-4 py-2"
                    >
                      Clear search
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowGeneratorModal(true)}
                      className="btn-primary flex items-center gap-2 text-xs px-4 py-2"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Create your first image</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {savedImages.map((image) => (
                  <div
                    key={image._id}
                    onClick={() => setSelectedImage(image)}
                    className="group relative flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c1017]/90 transition-all duration-200 hover:border-cyan-500/40 hover:shadow-[0_0_20px_rgba(6,182,212,0.15)] cursor-pointer"
                  >
                    {/* Thumbnail Viewport */}
                    <div className="relative aspect-square w-full overflow-hidden bg-black/40 flex items-center justify-center">
                      {brokenImageIds.has(image._id) ? (
                        <div className="flex flex-col items-center justify-center gap-1.5 text-ink-500 p-4 text-center">
                          <ImageIcon className="h-8 w-8 opacity-40" />
                          <span className="text-[11px]">Image unavailable</span>
                        </div>
                      ) : (
                        <img
                          src={image.url}
                          alt={image.prompt}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                          onError={() =>
                            setBrokenImageIds((prev) => new Set(prev).add(image._id))
                          }
                        />
                      )}

                      {/* Top Badges */}
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <span className="uppercase text-[10px] font-mono font-semibold bg-black/70 backdrop-blur-md px-1.5 py-0.5 rounded text-ink-300 border border-white/10">
                          {image.format || "png"}
                        </span>
                      </div>

                      {/* Hover Overlay with Action Buttons */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 flex flex-col justify-between p-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={(e) => handleCopyPrompt(e, image.prompt, image._id)}
                            title="Copy prompt"
                            className="p-1.5 rounded-lg bg-black/60 hover:bg-black/90 text-ink-300 hover:text-white backdrop-blur-md transition-colors"
                          >
                            {copiedId === image._id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            onClick={(e) => handleDownload(e, image)}
                            title="Download image"
                            className="p-1.5 rounded-lg bg-black/60 hover:bg-black/90 text-ink-300 hover:text-white backdrop-blur-md transition-colors"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setImageToDelete(image);
                            }}
                            title="Delete image"
                            className="p-1.5 rounded-lg bg-black/60 hover:bg-red-500/80 text-ink-300 hover:text-white backdrop-blur-md transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-white/90">
                          <span className="text-[11px] font-medium flex items-center gap-1">
                            <Maximize2 className="h-3 w-3" /> Preview
                          </span>
                          {image.dimensions && (
                            <span className="text-[10px] text-ink-400 font-mono">
                              {image.dimensions.width}×{image.dimensions.height}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer Info */}
                    <div className="p-3 bg-white/[0.02] flex-1 flex flex-col justify-between border-t border-white/[0.06]">
                      <p className="text-xs text-ink-200 line-clamp-2 leading-relaxed" title={image.prompt}>
                        {image.prompt}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-ink-500 pt-1 border-t border-white/[0.04]">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-2.5 w-2.5" />
                          {timeAgo(image.createdAt)}
                        </span>
                        {image.size ? <span>{formatSize(image.size)}</span> : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CHAT ATTACHMENTS (EXISTING FEATURE PRESERVED) */}
        {activeTab === "attachments" && (
          <div className="mt-6 animate-fade-in">
            {isAttachmentsLoading ? (
              <div className="mt-8 flex flex-col gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-16 rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : (!attachmentFiles || attachmentFiles.length === 0) ? (
              <div className="mt-8">
                <EmptyState
                  icon={<ImageIcon className="h-6 w-6" />}
                  title="No attachments in chats yet"
                  description="Images attached to messages in this workspace will automatically show up here."
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {attachmentFiles.map((f) => {
                  const isImg = f.attachment.mimeType?.startsWith("image/");
                  const cat = getFileCategory(f.attachment.name, f.attachment.mimeType);
                  const Icon = cat.icon;
                  const displayName = f.attachment.name || f.attachment.publicId?.split("/").pop() || "Attachment";

                  return (
                    <Link
                      key={`${f.messageId}-${f.attachment.publicId || f.attachment.url}`}
                      to={`/workspace/${workspaceId}/chat/${f.chatId}`}
                      className="panel flex items-center gap-4 p-3 transition hover:border-signal/50"
                    >
                      {isImg ? (
                        <img
                          src={f.attachment.url}
                          alt={displayName}
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-lg ${cat.bgClass} ${cat.borderClass} ${cat.colorClass} border`}>
                          <Icon className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-100">
                          {displayName}
                        </p>
                        <p className="truncate text-xs text-ink-500">from "{f.chatTitle}"</p>
                      </div>
                      <div className="shrink-0 text-right text-xs text-ink-500">
                        <p>{formatSize(f.attachment.size)}</p>
                        <p>{timeAgo(f.createdAt)}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Resolution Image Viewer Modal */}
      {selectedImage && (
        <ImageViewerModal
          open={Boolean(selectedImage)}
          onClose={() => setSelectedImage(null)}
          imageUrl={selectedImage.url}
          prompt={selectedImage.prompt}
          title={selectedImage.title}
          dimensions={selectedImage.dimensions}
          format={selectedImage.format}
          size={selectedImage.size}
          createdAt={selectedImage.createdAt}
          imageId={selectedImage._id}
          workspaceId={selectedImage.workspaceId}
          isSaved={true}
          onDelete={() => {
            setImageToDelete(selectedImage);
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(imageToDelete)}
        title="Delete Saved Image"
        message="Are you sure you want to remove this image from your Library? This will permanently delete the file from your storage."
        confirmLabel="Delete Image"
        danger={true}
        onConfirm={confirmDelete}
        onCancel={() => setImageToDelete(null)}
      />

      {/* Generate Image Modal inside Library */}
      <Modal
        open={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        title="AI Image Generator"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-ink-400 mb-2">
              Image Prompt
            </label>
            <textarea
              className="input w-full resize-none h-24 text-sm"
              placeholder="e.g. A neon-lit cybernetic laboratory with glowing holographic charts..."
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              className="btn-primary flex items-center gap-2"
              onClick={handleGenerateInLibrary}
              disabled={genLoading || !genPrompt.trim()}
            >
              {genLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {genLoading ? "Generating..." : "Generate Image"}
            </button>
          </div>

          {genError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              {genError}
            </div>
          )}

          {generatedResult && (
            <div className="mt-4 flex flex-col items-center gap-3">
              <div className="relative group w-full flex justify-center bg-[#070a0f] rounded-xl p-2 border border-white/[0.08]">
                <img
                  src={generatedResult}
                  alt={genPrompt}
                  className="max-h-72 w-full rounded-lg object-contain shadow-glow"
                />
              </div>
              <div className="w-full flex flex-wrap justify-between items-center gap-2 bg-[#0c1017] border border-white/[0.08] rounded-xl p-2.5">
                <GeneratedImageActions
                  imageUrl={generatedResult}
                  prompt={genPrompt}
                  workspaceId={workspaceId || null}
                  onSavedChange={() => refetchSaved()}
                />
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
