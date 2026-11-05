import React from "react";
import {
  FileText,
  FileSpreadsheet,
  FileCode,
  File,
  Download,
  AlertTriangle,
  Presentation,
  X,
} from "lucide-react";
import { MessageAttachment } from "@/types";

interface FileAttachmentCardProps {
  attachment: MessageAttachment;
  onRemove?: () => void;
  compact?: boolean;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function getFileCategory(filename?: string, mimeType?: string): {
  type: "pdf" | "word" | "excel" | "powerpoint" | "code" | "text" | "image" | "file";
  label: string;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  const ext = (filename?.split(".").pop() || "").toLowerCase();
  const mime = (mimeType || "").toLowerCase();

  if (ext === "pdf" || mime === "application/pdf") {
    return {
      type: "pdf",
      label: "PDF",
      colorClass: "text-red-400",
      bgClass: "bg-red-500/10",
      borderClass: "border-red-500/30",
      icon: FileText,
    };
  }

  if (ext === "docx" || ext === "doc" || mime.includes("word")) {
    return {
      type: "word",
      label: "DOCX",
      colorClass: "text-blue-400",
      bgClass: "bg-blue-500/10",
      borderClass: "border-blue-500/30",
      icon: FileText,
    };
  }

  if (
    ext === "xlsx" ||
    ext === "xls" ||
    ext === "csv" ||
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime === "text/csv"
  ) {
    return {
      type: "excel",
      label: ext.toUpperCase() || "XLSX",
      colorClass: "text-emerald-400",
      bgClass: "bg-emerald-500/10",
      borderClass: "border-emerald-500/30",
      icon: FileSpreadsheet,
    };
  }

  if (
    ext === "pptx" ||
    ext === "ppt" ||
    mime.includes("presentation") ||
    mime.includes("powerpoint")
  ) {
    return {
      type: "powerpoint",
      label: "PPTX",
      colorClass: "text-amber-400",
      bgClass: "bg-amber-500/10",
      borderClass: "border-amber-500/30",
      icon: Presentation,
    };
  }

  const codeExts = [
    "js", "jsx", "ts", "tsx", "py", "java", "c", "cpp", "h", "hpp",
    "cs", "go", "rs", "php", "rb", "html", "css", "scss", "json",
    "xml", "sql", "sh", "bash", "yml", "yaml"
  ];
  if (codeExts.includes(ext) || mime.includes("javascript") || mime.includes("json")) {
    return {
      type: "code",
      label: ext.toUpperCase() || "CODE",
      colorClass: "text-purple-400",
      bgClass: "bg-purple-500/10",
      borderClass: "border-purple-500/30",
      icon: FileCode,
    };
  }

  if (mime.startsWith("image/")) {
    return {
      type: "image",
      label: "IMG",
      colorClass: "text-cyan-400",
      bgClass: "bg-cyan-500/10",
      borderClass: "border-cyan-500/30",
      icon: File,
    };
  }

  if (ext === "txt" || ext === "md" || mime.startsWith("text/")) {
    return {
      type: "text",
      label: ext.toUpperCase() || "TXT",
      colorClass: "text-ink-300",
      bgClass: "bg-ink-500/10",
      borderClass: "border-ink-500/30",
      icon: FileText,
    };
  }

  return {
    type: "file",
    label: (ext || "FILE").toUpperCase(),
    colorClass: "text-indigo-400",
    bgClass: "bg-indigo-500/10",
    borderClass: "border-indigo-500/30",
    icon: File,
  };
}

export function FileAttachmentCard({
  attachment,
  onRemove,
  compact = false,
}: FileAttachmentCardProps) {
  const filename = attachment.name || attachment.publicId || "Document";
  const category = getFileCategory(filename, attachment.mimeType);
  const Icon = category.icon;
  const isImage = attachment.mimeType?.startsWith("image/");

  if (compact) {
    // Used in Prompt Composer preview chip
    return (
      <div
        className={`group relative flex items-center gap-2 rounded-xl border ${category.borderClass} ${category.bgClass} px-3 py-1.5 transition-all backdrop-blur-sm`}
      >
        <div className={`flex h-7 w-7 items-center justify-center rounded-lg bg-black/30 ${category.colorClass}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex flex-col max-w-[140px] truncate text-left">
          <span className="truncate text-xs font-medium text-white">{filename}</span>
          <span className="text-[10px] text-ink-400">{formatBytes(attachment.size)}</span>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="ml-1 rounded-full p-1 text-ink-400 hover:bg-white/10 hover:text-white transition-colors"
            title="Remove file"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    );
  }

  // Used in Message Bubbles and Library
  return (
    <div
      className={`group relative flex items-center justify-between gap-3 rounded-xl border ${category.borderClass} ${category.bgClass} p-3 max-w-sm transition-all hover:bg-opacity-20 backdrop-blur-md shadow-sm`}
    >
      <div className="flex items-center gap-3 overflow-hidden">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black/40 ${category.colorClass} border border-white/5`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-ink-100 group-hover:text-white transition-colors" title={filename}>
              {filename}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-ink-400">
            <span className="uppercase tracking-wider font-medium text-ink-300">
              {category.label}
            </span>
            <span>•</span>
            <span>{formatBytes(attachment.size)}</span>
            {attachment.status === "scanned_or_empty" && (
              <>
                <span>•</span>
                <span className="flex items-center gap-0.5 text-amber-400 font-medium" title="No text layer detected (scanned or image-only)">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  Scanned / Image
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <a
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          download={filename}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-ink-300 hover:bg-white/10 hover:text-white transition-colors"
          title={`Download ${filename}`}
        >
          <Download className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
