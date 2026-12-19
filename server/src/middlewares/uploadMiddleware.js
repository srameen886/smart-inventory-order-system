import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { MAX_PRODUCT_IMAGES } from '../config/cloudinary.js';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Invalid image format. Allowed formats: JPEG, PNG, WebP, GIF.'));
  }
};

const uploader = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter,
});

export const uploadProductImage = (req, res, next) => {
  const singleUpload = uploader.single('image');
  singleUpload(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Image file size must not exceed 5 MB'));
      }
      return next(new ApiError(400, `Upload error: ${err.message}`));
    }

    return next(err);
  });
};

/**
 * Multi-image upload for product create/update.
 * Accepts up to MAX_PRODUCT_IMAGES files in the `images` field. The legacy
 * single `image` field is still accepted so older clients keep working.
 * Exposes the combined list as `req.uploadedFiles`.
 */
export const uploadProductImages = (req, res, next) => {
  const multiUpload = uploader.fields([
    { name: 'images', maxCount: MAX_PRODUCT_IMAGES },
    { name: 'image', maxCount: 1 },
  ]);

  multiUpload(req, res, (err) => {
    if (!err) {
      const files = req.files || {};
      req.uploadedFiles = [...(files.image || []), ...(files.images || [])];
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'Each image file must not exceed 5 MB'));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new ApiError(400, `You can upload up to ${MAX_PRODUCT_IMAGES} images per product`)
        );
      }
      return next(new ApiError(400, `Upload error: ${err.message}`));
    }

    return next(err);
  });
};
