import { useParams, Link } from "react-router-dom";
import { FolderOpen, ImageIcon } from "lucide-react";
import { useLibrary } from "@/hooks/useLibrary";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function formatSize(bytes: number) {
  if (!bytes) return "";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function LibraryPage() {
  const { workspaceId } = useParams();
  const { data: files, isLoading } = useLibrary(workspaceId);

  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-signal-soft" />
          <h1 className="font-display text-2xl text-ink-100">Library</h1>
        </div>
        <p className="mt-1 text-sm text-ink-400">
          Every image shared across this workspace's chats, in one place.
        </p>

        {isLoading && (
          <div className="mt-10 flex justify-center">
            <Spinner />
          </div>
        )}

        {!isLoading && (files?.length ?? 0) === 0 && (
          <div className="mt-8">
            <EmptyState
              icon={<ImageIcon className="h-6 w-6" />}
              title="Nothing here yet"
              description="Images attached to messages in this workspace will show up here automatically."
            />
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2">
          {files?.map((f) => (
            <Link
              key={`${f.messageId}-${f.attachment.publicId}`}
              to={`/workspace/${workspaceId}/chat/${f.chatId}`}
              className="panel flex items-center gap-4 p-3 transition hover:border-signal/50"
            >
              <img
                src={f.attachment.url}
                alt=""
                className="h-14 w-14 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-100">
                  {f.attachment.publicId.split("/").pop()}
                </p>
                <p className="truncate text-xs text-ink-500">from "{f.chatTitle}"</p>
              </div>
              <div className="shrink-0 text-right text-xs text-ink-500">
                <p>{formatSize(f.attachment.size)}</p>
                <p>{timeAgo(f.createdAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
