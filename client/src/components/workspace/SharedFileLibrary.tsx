import { useState } from "react";
import { File as FileIcon, Upload, Trash2, Image, FileText, Code } from "lucide-react";
import { useFileUpload } from "@/hooks/useUpload";
import { SharedFile } from "@/types";

interface Props { workspaceId: string; files?: SharedFile[]; canManage: boolean; }

export function SharedFileLibrary({ workspaceId, files = [], canManage }: Props) {
  const upload = useFileUpload();
  
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await upload.mutateAsync(e.target.files[0]);
    }
  };

  const getIcon = (mime?: string) => {
    if (mime?.startsWith("image/")) return <Image className="h-5 w-5 text-nebula-400" />;
    if (mime?.includes("javascript") || mime?.includes("json")) return <Code className="h-5 w-5 text-aurora-400" />;
    return <FileText className="h-5 w-5 text-signal-400" />;
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-medium text-ink-100">Shared Files</h2>
        <div>
          <input type="file" id="file-upload" className="hidden" onChange={handleFileChange} />
          <label htmlFor="file-upload" className="btn-secondary cursor-pointer inline-flex items-center gap-2">
            <Upload className="h-4 w-4" /> Upload
          </label>
        </div>
      </div>
      
      {files.length === 0 ? (
        <div className="text-center py-12 text-ink-500">
          <FileIcon className="h-10 w-10 mx-auto mb-3 opacity-20" />
          <p>No files uploaded yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {files.map(file => (
            <div key={file._id || file.publicId} className="panel p-4 flex flex-col gap-3 group relative">
              <div className="flex items-start justify-between">
                <div className="p-2 bg-ink-900 rounded-lg">
                  {getIcon(file.mimeType)}
                </div>
                {canManage && (
                  <button className="btn-ghost !px-1.5 text-ink-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-ink-100 truncate" title={file.fileName}>{file.fileName}</p>
                <p className="text-xs text-ink-500 mt-1 flex justify-between">
                  <span>{(file.size / 1024).toFixed(1)} KB</span>
                  <span>{file.uploadedBy}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
