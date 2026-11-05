import { cloudinary } from "../../config/cloudinary";
import { logger } from "../../config/logger";

export async function uploadImageBuffer(
  buffer: Buffer,
  folder = "nexus-collabai",
  mimeType = "image/png"
): Promise<{
  url: string;
  publicId: string;
}> {
  try {
    return await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: "image" },
        (err, result) => {
          if (err || !result) {
            reject(err ?? new Error("Cloudinary image upload failed"));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      );
      stream.end(buffer);
    });
  } catch (err: any) {
    logger.warn({ err: err?.message }, "Cloudinary image upload failed; falling back to data URI");
    const publicId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const base64 = buffer.toString("base64");
    const url = `data:${mimeType};base64,${base64}`;
    return { url, publicId };
  }
}

export async function uploadFileBuffer(
  buffer: Buffer,
  folder = "nexus-collabai-files",
  mimeType = "application/octet-stream"
): Promise<{
  url: string;
  publicId: string;
}> {
  try {
    return await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: "auto" },
        (err, result) => {
          if (err || !result) {
            reject(err ?? new Error("Cloudinary auto file upload failed"));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      );
      stream.end(buffer);
    });
  } catch (err: any) {
    // If auto failed, attempt raw resource_type
    try {
      return await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: "raw" },
          (err2, result2) => {
            if (err2 || !result2) {
              reject(err2 ?? new Error("Cloudinary raw file upload failed"));
              return;
            }
            resolve({ url: result2.secure_url, publicId: result2.public_id });
          }
        );
        stream.end(buffer);
      });
    } catch (fallbackErr: any) {
      logger.warn({ err: fallbackErr?.message }, "Cloudinary file upload failed; falling back to data URI");
      const publicId = `file_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const base64 = buffer.toString("base64");
      const url = `data:${mimeType};base64,${base64}`;
      return { url, publicId };
    }
  }
}
