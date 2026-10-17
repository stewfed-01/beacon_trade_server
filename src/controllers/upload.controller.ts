import { Request, Response } from "express";
import {
  cloudinary,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
  CloudinaryAssetCategory,
  UploadResult,
  FOLDER_MAP,
} from "../libs/cloudinary";

/**
 * Extracts a single file from req.files or req.file across various possible field names.
 */
function extractSingleFile(req: Request): Express.Multer.File | undefined {
  if (req.file) return req.file;

  if (req.files) {
    if (Array.isArray(req.files)) {
      return req.files[0];
    }
    const filesMap = req.files as { [fieldname: string]: Express.Multer.File[] };
    const priorityFields = ["file", "certificate", "document", "image", "logo"];
    for (const field of priorityFields) {
      if (filesMap[field] && filesMap[field].length > 0) {
        return filesMap[field][0];
      }
    }
    // Fallback: check any field present in filesMap
    const firstKey = Object.keys(filesMap)[0];
    if (firstKey && filesMap[firstKey].length > 0) {
      return filesMap[firstKey][0];
    }
  }

  return undefined;
}

/**
 * Extracts all files from req.files across field names.
 */
function extractMultipleFiles(req: Request): Express.Multer.File[] {
  const result: Express.Multer.File[] = [];

  if (req.file) {
    result.push(req.file);
  }

  if (req.files) {
    if (Array.isArray(req.files)) {
      result.push(...req.files);
    } else {
      const filesMap = req.files as { [fieldname: string]: Express.Multer.File[] };
      for (const fieldName of Object.keys(filesMap)) {
        if (Array.isArray(filesMap[fieldName])) {
          result.push(...filesMap[fieldName]);
        }
      }
    }
  }

  return result;
}

/**
 * POST /api/upload
 * Universal single-file upload for images, brand certificates, technical datasheets, and documents.
 */
export async function uploadSingleAsset(req: Request, res: Response): Promise<void> {
  try {
    const file = extractSingleFile(req);
    if (!file) {
      res.status(400).json({
        success: false,
        message: "No file provided. Please attach a file under 'file', 'certificate', 'document', or 'image'.",
      });
      return;
    }

    // Determine category / folder
    let category: CloudinaryAssetCategory | undefined =
      (req.body?.category as CloudinaryAssetCategory) ||
      (req.query?.category as CloudinaryAssetCategory);

    // If file field was 'certificate', default category to certificates
    if (!category && file.fieldname === "certificate") {
      category = "certificates";
    }

    const customFilename = req.body?.customFilename || req.query?.filename;
    const tagsParam = req.body?.tags || req.query?.tags;
    const tags = Array.isArray(tagsParam)
      ? tagsParam
      : typeof tagsParam === "string"
      ? tagsParam.split(",").map((t) => t.trim())
      : undefined;

    const result: UploadResult = await uploadBufferToCloudinary(
      file.buffer,
      file.originalname,
      file.mimetype,
      {
        category,
        customFilename,
        tags,
      }
    );

    res.status(201).json({
      success: true,
      message: `${result.resource_type === "raw" ? "Document / Certificate" : "Image"} uploaded successfully`,
      asset: {
        url: result.secure_url,
        key: result.public_id,
        public_id: result.public_id,
        name: result.name,
        format: result.format,
        resource_type: result.resource_type,
        sizeBytes: result.sizeBytes,
        mimeType: result.mimeType,
        width: result.width,
        height: result.height,
      },
      // Convenience payloads matching Mongoose schemas
      mediaAsset: result.mediaAsset,
      fileAsset: result.fileAsset,
    });
  } catch (error: any) {
    console.error("❌ Cloudinary Single Upload Error:", error);
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to upload file to Cloudinary",
    });
  }
}

/**
 * POST /api/upload/multiple
 * Multi-file upload for product galleries, project photos, or batches of certificates.
 */
export async function uploadMultipleAssets(req: Request, res: Response): Promise<void> {
  try {
    const files = extractMultipleFiles(req);
    if (!files || files.length === 0) {
      res.status(400).json({
        success: false,
        message: "No files provided. Please attach files under 'files', 'images', or 'documents'.",
      });
      return;
    }

    const category: CloudinaryAssetCategory | undefined =
      (req.body?.category as CloudinaryAssetCategory) ||
      (req.query?.category as CloudinaryAssetCategory);

    // Concurrently upload all files
    const uploadPromises = files.map((file) =>
      uploadBufferToCloudinary(file.buffer, file.originalname, file.mimetype, {
        category,
      })
    );

    const results: UploadResult[] = await Promise.all(uploadPromises);

    res.status(201).json({
      success: true,
      message: `Successfully uploaded ${results.length} asset(s)`,
      count: results.length,
      assets: results.map((r) => ({
        url: r.secure_url,
        key: r.public_id,
        public_id: r.public_id,
        name: r.name,
        format: r.format,
        resource_type: r.resource_type,
        sizeBytes: r.sizeBytes,
        mimeType: r.mimeType,
        width: r.width,
        height: r.height,
      })),
      mediaAssets: results.map((r) => r.mediaAsset),
      fileAssets: results.map((r) => r.fileAsset),
    });
  } catch (error: any) {
    console.error("❌ Cloudinary Batch Upload Error:", error);
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to batch upload files to Cloudinary",
    });
  }
}

/**
 * POST /api/upload/brand-assets
 * Specialized upload handler for Brand creation/updating:
 * Handles brand logo (image) and brand dealer proof certificate (PDF or scanned image) in one request.
 */
export async function uploadBrandAssetsHandler(req: Request, res: Response): Promise<void> {
  try {
    const filesMap = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const logoFile = filesMap?.["logo"]?.[0];
    const certFile = filesMap?.["certificate"]?.[0] || filesMap?.["file"]?.[0];

    if (!logoFile && !certFile) {
      res.status(400).json({
        success: false,
        message: "Please attach at least a 'logo' image or a 'certificate' document.",
      });
      return;
    }

    let logoAsset: UploadResult | undefined;
    let certAsset: UploadResult | undefined;

    if (logoFile) {
      logoAsset = await uploadBufferToCloudinary(
        logoFile.buffer,
        logoFile.originalname,
        logoFile.mimetype,
        { category: "brands" }
      );
    }

    if (certFile) {
      certAsset = await uploadBufferToCloudinary(
        certFile.buffer,
        certFile.originalname,
        certFile.mimetype,
        { category: "certificates" }
      );
    }

    res.status(201).json({
      success: true,
      message: "Brand assets uploaded successfully",
      logo: logoAsset ? logoAsset.mediaAsset : undefined,
      dealerProofDocument: certAsset ? certAsset.fileAsset : undefined,
    });
  } catch (error: any) {
    console.error("❌ Brand Assets Upload Error:", error);
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to upload brand assets",
    });
  }
}

/**
 * DELETE /api/upload
 * Deletes an asset from Cloudinary using public_id and optional resource_type.
 */
export async function deleteAsset(req: Request, res: Response): Promise<void> {
  try {
    const publicId = (req.body?.public_id || req.body?.key || req.query?.public_id || req.query?.key) as string;
    const resourceType =
      ((req.body?.resource_type || req.query?.resource_type) as "image" | "raw" | "video") || "image";

    if (!publicId) {
      res.status(400).json({
        success: false,
        message: "Missing 'public_id' or 'key' parameter for asset deletion.",
      });
      return;
    }

    const response = await deleteFromCloudinary(publicId, resourceType);

    res.status(200).json({
      success: true,
      message: `Asset "${publicId}" deleted successfully`,
      response,
    });
  } catch (error: any) {
    console.error("❌ Cloudinary Delete Error:", error);
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to delete asset from Cloudinary",
    });
  }
}

/**
 * GET /api/upload/status
 * Health and configuration check for Cloudinary storage.
 */
export async function getUploadStatus(_req: Request, res: Response): Promise<void> {
  try {
    const isConfigured = Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );

    if (!isConfigured) {
      res.status(200).json({
        status: "misconfigured",
        message: "Cloudinary credentials not configured in environment.",
        cloudName: null,
      });
      return;
    }

    const ping = await cloudinary.api.ping();

    res.status(200).json({
      status: "connected",
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      pingStatus: ping.status,
      folders: FOLDER_MAP,
      supportedAssetTypes: [
        "Images (JPEG, PNG, WebP, SVG, AVIF, GIF)",
        "Brand Certificates (PDF, JPEG, PNG, DOCX)",
        "Technical Datasheets & SDS (PDF)",
        "Documents & Brochures (PDF, Excel, Word, CSV)",
      ],
    });
  } catch (error: any) {
    console.error("❌ Cloudinary Status Check Error:", error);
    res.status(500).json({
      status: "error",
      message: error?.message || "Failed to ping Cloudinary API",
    });
  }
}
