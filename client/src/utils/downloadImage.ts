/**
 * Helper to download an AI-generated image directly to the user's device.
 * Handles base64 data URIs, local URLs, and remote cross-origin URLs via direct blob or backend proxy.
 */

export interface DownloadImageOptions {
  url: string;
  prompt?: string;
  fallbackFilename?: string;
  format?: string;
}

export function generateFilename(prompt?: string, format = "png"): string {
  const timestamp = new Date()
    .toISOString()
    .split("-")
    .join("")
    .split(":")
    .join("")
    .split("T")
    .join("")
    .slice(0, 14);

  const cleanExt = (format || "png").toLowerCase().replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "");

  if (!prompt || !prompt.trim()) {
    return `nexus-generated-image-${timestamp}.${cleanExt}`;
  }

  // Create clean slug from prompt
  const slug = prompt
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);

  return `nexus-${slug || "image"}-${timestamp}.${cleanExt}`;
}

export async function downloadImage(options: DownloadImageOptions): Promise<{ success: boolean; error?: string }> {
  const { url, prompt, fallbackFilename, format = "png" } = options;

  if (!url) {
    return { success: false, error: "No image URL provided" };
  }

  const filename = fallbackFilename || generateFilename(prompt, format);

  try {
    // 1. Data URI handling (Base64)
    if (url.startsWith("data:image/")) {
      const response = await fetch(url);
      const blob = await response.blob();
      triggerBlobDownload(blob, filename);
      return { success: true };
    }

    // 2. Direct fetch with Blob (works for same-origin or CORS-permissive hosts)
    try {
      const res = await fetch(url, { mode: "cors" });
      if (res.ok) {
        const blob = await res.blob();
        triggerBlobDownload(blob, filename);
        return { success: true };
      }
    } catch {
      // CORS or network restriction blocked direct fetch — proceed to backend proxy
    }

    // 3. Fallback: Use backend download proxy with Content-Disposition: attachment
    const proxyUrl = `/api/ai/download-proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
    
    // Trigger download via hidden iframe or anchor
    const link = document.createElement("a");
    link.href = proxyUrl;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      document.body.removeChild(link);
    }, 1000);

    return { success: true };
  } catch (err: any) {
    console.error("Failed to download image:", err);
    return { success: false, error: err?.message || "Failed to download image file" };
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();

  // Clean up object URL after download triggered
  setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
    document.body.removeChild(link);
  }, 1000);
}

