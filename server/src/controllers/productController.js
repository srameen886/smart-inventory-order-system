import crypto from 'crypto';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { Cart } from '../models/Cart.js';
import { InventoryLog } from '../models/InventoryLog.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  uploadBufferToCloudinary,
  uploadManyToCloudinary,
  deleteManyFromCloudinary,
  deleteFromCloudinary,
  PRODUCT_IMAGE_FOLDER,
  MAX_PRODUCT_IMAGES,
} from '../config/cloudinary.js';

const parseBoolean = (val, defaultVal = true) => {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  return String(val).toLowerCase() === 'true';
};

const generateSku = () => `PRD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const isHttpUrl = (value) => {
  try {
    const { protocol } = new URL(String(value).trim());
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

// Normalizes a list of {url, publicId} entries, rejecting non-http(s) URLs and de-duplicating.
const normalizeImageEntries = (entries) => {
  const seen = new Set();
  const result = [];
  for (const entry of entries) {
    if (!entry || typeof entry.url !== 'string' || !entry.url.trim()) continue;
    const url = entry.url.trim();
    if (!isHttpUrl(url)) {
      throw new ApiError(400, `Invalid image URL: ${url}`);
    }
    if (seen.has(url)) continue;
    seen.add(url);
    result.push({ url, publicId: typeof entry.publicId === 'string' ? entry.publicId.trim() : '' });
  }
  return result;
};

// `existingImages` is sent by the admin form as a JSON string (multipart) or an array (JSON body).
// Returns null when the client did not send it (legacy single-image requests).
const parseExistingImages = (raw) => {
  if (raw === undefined || raw === null) return null;
  let parsed = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new ApiError(400, 'existingImages must be valid JSON');
    }
  }
  if (!Array.isArray(parsed)) {
    throw new ApiError(400, 'existingImages must be an array');
  }
  return normalizeImageEntries(parsed);
};

const getUploadedFiles = (req) => req.uploadedFiles || (req.file ? [req.file] : []);

const assertImageLimit = (total) => {
  if (total > MAX_PRODUCT_IMAGES) {
    throw new ApiError(400, `A product can have at most ${MAX_PRODUCT_IMAGES} images`);
  }
};

export const uploadStandaloneProductImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please select an image file to upload');
  }

  const uploaded = await uploadBufferToCloudinary(req.file.buffer);
  res.status(200).json(new ApiResponse(200, uploaded, 'Image uploaded to Cloudinary successfully'));
});

export const deleteStandaloneProductImage = asyncHandler(async (req, res) => {
  const { publicId } = req.body;
  if (!publicId || typeof publicId !== 'string') {
    throw new ApiError(400, 'Cloudinary publicId is required');
  }

  if (!publicId.startsWith(`${PRODUCT_IMAGE_FOLDER}/`)) {
    throw new ApiError(400, 'Invalid Cloudinary publicId for a product image');
  }

  await deleteFromCloudinary(publicId);
  res.status(200).json(new ApiResponse(200, null, 'Image removed from Cloudinary'));
});

export const getProducts = asyncHandler(async (req, res) => {
  const {
    search = '',
    category = '',
    stockStatus = '',
    minPrice,
    maxPrice,
    sort = 'newest',
    page = 1,
    limit = 12,
    includeInactive = 'false',
  } = req.query;

  const filter = {};
  if (includeInactive !== 'true') {
    filter.isActive = true;
  }

  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }, { description: regex }];
  }

  if (category) {
    if (mongoose.Types.ObjectId.isValid(category)) {
      filter.category = category;
    } else {
      const catDoc = await Category.findOne({ slug: category.toLowerCase() });
      if (catDoc) {
        filter.category = catDoc._id;
      }
    }
  }

  if (stockStatus === 'in_stock') {
    filter.stock = { $gt: 0 };
  } else if (stockStatus === 'out_of_stock') {
    filter.stock = { $lte: 0 };
  } else if (stockStatus === 'low_stock') {
    filter.$expr = {
      $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }],
    };
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined && minPrice !== '') filter.price.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter.price.$lte = Number(maxPrice);
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    stock_asc: { stock: 1 },
    stock_desc: { stock: -1 },
    name_asc: { name: 1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(sortBy)
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum) || 1,
        },
      },
      'Products fetched successfully'
    )
  );
});

export const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };

  const product = await Product.findOne(query).populate('category', 'name slug');
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  res.status(200).json(new ApiResponse(200, { product }, 'Product fetched successfully'));
});

export const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    sku,
    description,
    category,
    brand,
    price,
    discountPrice,
    unit,
    stock,
    lowStockThreshold,
    images,
    imageUrl,
    imagePublicId,
    existingImages,
    isActive,
  } = req.body;

  const catExists = await Category.findById(category);
  if (!catExists) {
    throw new ApiError(400, 'Selected category does not exist');
  }

  // Images that are already hosted (external URLs / previously uploaded assets)
  let baseImages = parseExistingImages(existingImages);
  if (baseImages === null) {
    if (Array.isArray(images) && images.length > 0) {
      baseImages = normalizeImageEntries(images);
    } else if (imageUrl && imageUrl.trim()) {
      baseImages = normalizeImageEntries([{ url: imageUrl, publicId: imagePublicId }]);
    } else {
      baseImages = [];
    }
  }

  const files = getUploadedFiles(req);
  assertImageLimit(baseImages.length + files.length);

  // Upload new files to Cloudinary (all-or-nothing)
  const uploadedImages = await uploadManyToCloudinary(files);
  const normalizedImages = [...baseImages, ...uploadedImages];

  const initialStock = Number(stock) || 0;
  const resolvedSku = sku && sku.trim() ? sku.trim().toUpperCase() : generateSku();

  let product;
  try {
    product = await Product.create({
      name: name.trim(),
      sku: resolvedSku,
      description: description.trim(),
      category,
      brand: brand?.trim() || '',
      price: Number(price),
      discountPrice:
        discountPrice !== undefined && discountPrice !== '' && discountPrice !== null
          ? Number(discountPrice)
          : null,
      unit: unit?.trim() || 'pcs',
      stock: initialStock,
      lowStockThreshold:
        lowStockThreshold !== undefined && lowStockThreshold !== ''
          ? Number(lowStockThreshold)
          : 10,
      images: normalizedImages,
      isActive: parseBoolean(isActive, true),
    });
  } catch (error) {
    // Do not leave orphaned Cloudinary assets when the product could not be saved (e.g. duplicate SKU)
    await deleteManyFromCloudinary(uploadedImages.map((img) => img.publicId));
    throw error;
  }

  if (initialStock > 0) {
    await InventoryLog.create({
      product: product._id,
      productSnapshot: { name: product.name, sku: product.sku },
      changeType: 'INITIAL',
      quantityChange: initialStock,
      previousStock: 0,
      newStock: initialStock,
      performedBy: req.user._id,
      performedByName: req.user.name,
      note: 'Initial product stock added',
    });
  }

  const populated = await Product.findById(product._id).populate('category', 'name slug');
  res.status(201).json(new ApiResponse(201, { product: populated }, 'Product created successfully'));
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const previousStock = product.stock;
  const oldPublicIds = (product.images || []).map((img) => img.publicId).filter(Boolean);

  const {
    name,
    sku,
    description,
    category,
    brand,
    price,
    discountPrice,
    unit,
    stock,
    lowStockThreshold,
    images,
    imageUrl,
    imagePublicId,
    existingImages,
    removeImage,
    isActive,
  } = req.body;

  if (category) {
    const catExists = await Category.findById(category);
    if (!catExists) {
      throw new ApiError(400, 'Selected category does not exist');
    }
    product.category = category;
  }

  if (name !== undefined) product.name = name.trim();
  if (sku !== undefined && sku.trim()) product.sku = sku.trim().toUpperCase();
  if (description !== undefined) product.description = description.trim();
  if (brand !== undefined) product.brand = brand.trim();
  if (price !== undefined) product.price = Number(price);
  if (discountPrice !== undefined) {
    product.discountPrice =
      discountPrice !== '' && discountPrice !== null ? Number(discountPrice) : null;
  }
  if (unit !== undefined) product.unit = unit.trim() || 'pcs';
  if (stock !== undefined) product.stock = Math.max(0, Number(stock));
  if (lowStockThreshold !== undefined && lowStockThreshold !== '') {
    product.lowStockThreshold = Math.max(0, Number(lowStockThreshold));
  }
  if (isActive !== undefined) product.isActive = parseBoolean(isActive, product.isActive);

  // ---- Image handling -------------------------------------------------------
  // New protocol: `existingImages` (JSON) lists the images to keep, new files are appended.
  // Legacy protocol (no `existingImages`): a file replaces everything, or removeImage / images / imageUrl.
  const files = getUploadedFiles(req);
  const keptFromClient = parseExistingImages(existingImages);
  let uploadedImages = [];
  let nextImages = null; // null = images untouched

  if (keptFromClient !== null) {
    // Only trust publicIds that really belong to this product; anything else is treated as an external URL
    const ownedIds = new Set(oldPublicIds);
    const kept = keptFromClient.map((img) => ({
      url: img.url,
      publicId: ownedIds.has(img.publicId) ? img.publicId : '',
    }));
    assertImageLimit(kept.length + files.length);
    uploadedImages = await uploadManyToCloudinary(files);
    nextImages = [...kept, ...uploadedImages];
  } else if (files.length > 0) {
    assertImageLimit(files.length);
    uploadedImages = await uploadManyToCloudinary(files);
    nextImages = uploadedImages;
  } else if (parseBoolean(removeImage, false)) {
    nextImages = [];
  } else if (Array.isArray(images)) {
    nextImages = normalizeImageEntries(images);
    assertImageLimit(nextImages.length);
  } else if (imageUrl !== undefined) {
    nextImages = imageUrl.trim()
      ? normalizeImageEntries([{ url: imageUrl, publicId: imagePublicId }])
      : [];
  }

  if (nextImages !== null) {
    product.images = nextImages;
  }

  try {
    await product.save();
  } catch (error) {
    // Roll back freshly uploaded assets if the product could not be saved
    await deleteManyFromCloudinary(uploadedImages.map((img) => img.publicId));
    throw error;
  }

  // Clean up any replaced or removed Cloudinary images
  if (nextImages !== null) {
    const nextPublicIds = new Set(nextImages.map((img) => img.publicId).filter(Boolean));
    await deleteManyFromCloudinary(oldPublicIds.filter((pid) => !nextPublicIds.has(pid)));
  }

  if (stock !== undefined && product.stock !== previousStock) {
    await InventoryLog.create({
      product: product._id,
      productSnapshot: { name: product.name, sku: product.sku },
      changeType: 'MANUAL_ADJUSTMENT',
      quantityChange: product.stock - previousStock,
      previousStock,
      newStock: product.stock,
      performedBy: req.user._id,
      performedByName: req.user.name,
      note: 'Stock updated via product edit',
    });
  }

  const populated = await Product.findById(product._id).populate('category', 'name slug');
  res.status(200).json(new ApiResponse(200, { product: populated }, 'Product updated successfully'));
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const publicIds = (product.images || []).map((img) => img.publicId).filter(Boolean);

  // Clean up product from any active shopping carts
  await Cart.updateMany({}, { $pull: { items: { product: product._id } } });

  await product.deleteOne();

  await deleteManyFromCloudinary(publicIds);

  res.status(200).json(new ApiResponse(200, null, 'Product deleted successfully'));
});
