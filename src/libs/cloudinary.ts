import { v2 as cloudinary, UploadApiResponse, UploadApiErrorResponse } from "cloudinary";
import dotenv from "dotenv";
import { IMediaAsset, IFileAsset } from "../models/_shared/common";

dotenv.config();

// Ensure Cloudinary is configured
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

/** Available asset categories & folders within Cloudinary */
export type CloudinaryAssetCategory =
  | "certificates"
  | "brands"
  | "products"
  | "datasheets"
  | "projects"
  | "applications"
  | "general";

/** Standard folder mapping under 'beacon-trade' */
export const FOLDER_MAP: Record<CloudinaryAssetCategory, string> = {
  certificates: "beacon-trade/certificates",
  brands: "beacon-trade/brands",
  products: "beacon-trade/products",
  datasheets: "beacon-trade/datasheets",
  projects: "beacon-trade/projects",
  applications: "beacon-trade/applications",
  general: "beacon-trade/general",
};

export interface UploadOptions {
  folder?: string;
  category?: CloudinaryAssetCategory;
  customFilename?: string;
  resourceType?: "auto" | "image" | "raw" | "video";
  tags?: string[];
}

export interface UploadResult {
  url: string;
  secure_url: string;
  public_id: string;
  key: string;
  resource_type: string;
  format: string;
  bytes: number;
  sizeBytes: number;
  name: string;
  mimeType: string;
  width?: number;
  height?: number;
  mediaAsset: IMediaAsset;
  fileAsset: IFileAsset;
}

/**
 * Checks if a given MIME type is an image format supported by Cloudinary image transforms.
 */
export function isImageMime(mimeType: string): boolean {
  return /^image\/(jpeg|jpg|png|webp|svg\+xml|gif|avif|tiff|bmp)$/i.test(mimeType);
}

/**
 * Checks if a given MIME type is a document/certificate/raw asset (PDF, Word, Excel, CSV, etc.)
 */
export function isDocumentMime(mimeType: string): boolean {
  return /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|application\/vnd\.ms-excel|text\/plain|text\/csv)$/i.test(
    mimeType
  );
}

/**
 * Sanitizes a filename for Cloudinary public_id (keeps alphanumeric, dashes, and underscores)
 */
export function sanitizeFilename(filename: string): string {
  const nameWithoutExt = filename.substring(0, filename.lastIndexOf(".")) || filename;
  const clean = nameWithoutExt
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return clean || "asset";
}

/**
 * Uploads an in-memory buffer to Cloudinary.
 * Handles both images and raw documents (PDF certificates, datasheets, etc.) seamlessly.
 */
export async function uploadBufferToCloudinary(
  buffer: Buffer,
  originalFilename: string,
  mimeType: string,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const isImage = isImageMime(mimeType);
  
  // Decide Cloudinary resource_type:
  // - Images use "image" so Cloudinary can provide image CDN optimizations.
  // - Documents/Certificates (PDF, docx, etc.) use "raw" so original binary integrity is preserved.
  const resourceType: "image" | "raw" =
    options.resourceType && options.resourceType !== "auto"
      ? (options.resourceType as "image" | "raw")
      : isImage
      ? "image"
      : "raw";

  // Determine target folder
  let targetFolder = options.folder;
  if (!targetFolder && options.category && FOLDER_MAP[options.category]) {
    targetFolder = FOLDER_MAP[options.category];
  }
  if (!targetFolder) {
    targetFolder = isImage ? FOLDER_MAP.general : FOLDER_MAP.certificates;
  }

  // Extract file extension and sanitize base name
  const lastDotIndex = originalFilename.lastIndexOf(".");
  const ext = lastDotIndex !== -1 ? originalFilename.substring(lastDotIndex).toLowerCase() : "";
  const baseName = sanitizeFilename(options.customFilename || originalFilename);
  const timestamp = Date.now();

  // For raw assets (e.g. PDFs, docs), Cloudinary requires the extension in public_id
  // so the generated download URL retains the correct extension and mime type.
  const publicId = resourceType === "raw" ? `${baseName}_${timestamp}${ext}` : `${baseName}_${timestamp}`;

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: targetFolder,
        public_id: publicId,
        resource_type: resourceType,
        tags: options.tags || ["beacon-trade", options.category || "asset"],
        use_filename: false,
        unique_filename: false,
        overwrite: true,
      },
      (error: UploadApiErrorResponse | undefined, result: UploadApiResponse | undefined) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload failed with empty response"));
        }

        const secureUrl = result.secure_url || result.url;
        const finalFormat = result.format || (ext.replace(".", "") || "raw");

        // Format according to Mongoose IMediaAsset
        const mediaAsset: IMediaAsset = {
          url: secureUrl,
          key: result.public_id,
          alt: originalFilename,
          width: result.width,
          height: result.height,
          mimeType: mimeType,
          sizeBytes: result.bytes,
        };

        // Format according to Mongoose IFileAsset (for brand certificates, datasheets, etc.)
        const fileAsset: IFileAsset = {
          url: secureUrl,
          key: result.public_id,
          name: originalFilename,
          mimeType: mimeType,
          sizeBytes: result.bytes,
        };

        resolve({
          url: result.url,
          secure_url: secureUrl,
          public_id: result.public_id,
          key: result.public_id,
          resource_type: result.resource_type,
          format: finalFormat,
          bytes: result.bytes,
          sizeBytes: result.bytes,
          name: originalFilename,
          mimeType: mimeType,
          width: result.width,
          height: result.height,
          mediaAsset,
          fileAsset,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Extracts a Cloudinary public ID from either a stored key or a full Cloudinary URL.
 */
export function extractCloudinaryPublicId(urlOrKey: string): string | null {
  if (!urlOrKey) return null;
  if (!urlOrKey.includes("cloudinary.com")) {
    return urlOrKey.replace(/\.[a-zA-Z0-9]+$/, "");
  }
  const uploadIdx = urlOrKey.indexOf("/upload/");
  if (uploadIdx === -1) return null;
  const afterUpload = urlOrKey.substring(uploadIdx + "/upload/".length).split("?")[0];
  const parts = afterUpload.split("/");
  const beaconIndex = parts.indexOf("beacon-trade");
  if (beaconIndex !== -1) {
    return parts.slice(beaconIndex).join("/").replace(/\.[a-zA-Z0-9]+$/, "");
  }
  let startIndex = 0;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].match(/^v\d+$/)) {
      startIndex = i + 1;
      break;
    }
  }
  return parts.slice(startIndex).join("/").replace(/\.[a-zA-Z0-9]+$/, "");
}

/**
 * Deletes an asset from Cloudinary by its public ID or full URL and resource type.
 */
export async function deleteFromCloudinary(
  publicIdOrUrl: string,
  resourceType: "image" | "raw" | "video" = "image"
): Promise<{ result: string }> {
  const publicId = extractCloudinaryPublicId(publicIdOrUrl) || publicIdOrUrl;
  return new Promise((resolve, reject) => {
    cloudinary.uploader.destroy(publicId, { resource_type: resourceType }, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
  });
}

