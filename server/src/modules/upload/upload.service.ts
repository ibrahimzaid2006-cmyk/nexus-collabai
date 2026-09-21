import { cloudinary } from "../../config/cloudinary";

export async function uploadImageBuffer(buffer: Buffer, folder = "nexus-collabai"): Promise<{
  url: string;
  publicId: string;
}> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: "image" }, (err, result) => {
      if (err || !result) {
        reject(err ?? new Error("Cloudinary image upload failed"));
        return;
      }
      resolve({ url: result.secure_url, publicId: result.public_id });
    });
    stream.end(buffer);
  });
}

export async function uploadFileBuffer(buffer: Buffer, folder = "nexus-collabai-files"): Promise<{
  url: string;
  publicId: string;
}> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: "auto" }, (err, result) => {
      if (err || !result) {
        reject(err ?? new Error("Cloudinary file upload failed"));
        return;
      }
      resolve({ url: result.secure_url, publicId: result.public_id });
    });
    stream.end(buffer);
  });
}
