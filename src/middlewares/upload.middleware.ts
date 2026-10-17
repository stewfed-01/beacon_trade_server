import multer, { FileFilterCallback } from "multer";
import { Request, Response, NextFunction } from "express";
import { isImageMime, isDocumentMime } from "../libs/cloudinary";

// In-memory buffer storage: no temporary files left on disk
const storage = multer.memoryStorage();

// Maximum file size (25MB to accommodate multi-page PDF certificates, technical datasheets, and high-res assets)
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

/**
 * Universal file filter accepting images and valid documents/certificates.
 */
function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  const mime = file.mimetype.toLowerCase();

  if (isImageMime(mime) || isDocumentMime(mime)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Unsupported file type: "${file.mimetype}". Allowed types include images (PNG, JPG, WebP, SVG) and documents/certificates (PDF, DOC, DOCX, XLS, XLSX, CSV).`
      )
    );
  }
}

/**
 * Image-only file filter (for strictly image endpoints like logos or product galleries).
 */
function imageOnlyFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  if (isImageMime(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File must be an image. Received MIME type: "${file.mimetype}".`));
  }
}

/**
 * Certificate and document-only file filter.
 */
function documentOnlyFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) {
  const mime = file.mimetype.toLowerCase();
  // Certificates may also be scanned JPG/PNG images or PDFs
  if (isDocumentMime(mime) || isImageMime(mime)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Invalid certificate format: "${file.mimetype}". Expected PDF or scanned document image.`
      )
    );
  }
}

// Multer instances
export const multerUniversal = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter,
});

export const multerImageOnly = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max for images
  fileFilter: imageOnlyFilter,
});

export const multerDocumentOnly = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: documentOnlyFilter,
});

/**
 * Middleware wrapper that intercepts Multer errors (e.g. file size exceeded, unexpected field)
 * and formats them into clean JSON error responses.
 */
export function handleMulterError(
  multerMiddleware: (req: Request, res: Response, next: NextFunction) => void
) {
  return (req: Request, res: Response, next: NextFunction) => {
    multerMiddleware(req, res, (err: any) => {
      if (!err) return next();

      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            success: false,
            message: `File is too large. Maximum allowed size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.`,
            code: err.code,
          });
        }
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return res.status(400).json({
            success: false,
            message: `Unexpected file field: "${err.field}". Please use "file", "certificate", or "image".`,
            code: err.code,
          });
        }
        return res.status(400).json({
          success: false,
          message: `Multer upload error: ${err.message}`,
          code: err.code,
        });
      }

      return res.status(400).json({
        success: false,
        message: err.message || "File upload validation failed",
      });
    });
  };
}

// Pre-configured middlewares for common route scenarios:

/** Accepts a single file from fields: 'file', 'certificate', 'document', or 'image' */
export const uploadSingleAny = handleMulterError(
  multerUniversal.fields([
    { name: "file", maxCount: 1 },
    { name: "certificate", maxCount: 1 },
    { name: "document", maxCount: 1 },
    { name: "image", maxCount: 1 },
    { name: "logo", maxCount: 1 },
  ])
);

/** Accepts multiple files (up to 10) from field: 'files' or 'images' */
export const uploadMultipleAny = handleMulterError(
  multerUniversal.fields([
    { name: "files", maxCount: 10 },
    { name: "images", maxCount: 10 },
    { name: "documents", maxCount: 10 },
  ])
);

/** Accepts brand dealer proof uploads: logo image and certificate document */
export const uploadBrandAssets = handleMulterError(
  multerUniversal.fields([
    { name: "logo", maxCount: 1 },
    { name: "certificate", maxCount: 1 },
    { name: "file", maxCount: 1 },
  ])
);

/** Accepts product uploads: multiple product images and technical datasheet PDF */
export const uploadProductAssets = handleMulterError(
  multerUniversal.fields([
    { name: "images", maxCount: 10 },
    { name: "image", maxCount: 1 },
    { name: "datasheet", maxCount: 1 },
    { name: "file", maxCount: 1 },
  ])
);
