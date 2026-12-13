import { v2 as cloudinary } from "cloudinary";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function configureCloudinary() {
  if (!isCloudinaryConfigured()) return false;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return true;
}

export function uploadMenuImage(buffer) {
  if (!configureCloudinary()) {
    throw new AppError("Image upload is not configured", 503);
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "lumiere/menu", resource_type: "image" },
      (error, result) => {
        if (error || !result?.secure_url) {
          logger.error("Cloudinary upload failed", { message: error?.message || "empty result" });
          reject(new AppError("Image upload failed", 502));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

export async function deleteMenuImage(publicId) {
  if (!publicId || !configureCloudinary()) return;
  const result = await cloudinary.uploader.destroy(publicId);
  if (result?.result !== "ok" && result?.result !== "not found") {
    logger.warn("Cloudinary delete did not confirm removal", { result: result?.result });
  }
}
