import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getCategories = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { isActive: true };

  const categories = await Category.find(filter).sort({ name: 1 });
  res.status(200).json(new ApiResponse(200, { categories }, 'Categories fetched successfully'));
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, isActive } = req.body;

  const existing = await Category.findOne({
    name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
  });
  if (existing) {
    throw new ApiError(409, 'A category with this name already exists');
  }

  const category = await Category.create({
    name: name.trim(),
    description: description || '',
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });

  res.status(201).json(new ApiResponse(201, { category }, 'Category created successfully'));
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const { name, description, isActive } = req.body;
  if (name !== undefined) category.name = name.trim();
  if (description !== undefined) category.description = description;
  if (isActive !== undefined) category.isActive = Boolean(isActive);

  await category.save();
  res.status(200).json(new ApiResponse(200, { category }, 'Category updated successfully'));
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const productCount = await Product.countDocuments({ category: category._id });
  if (productCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete category "${category.name}" because ${productCount} product(s) belong to it`
    );
  }

  await category.deleteOne();
  res.status(200).json(new ApiResponse(200, null, 'Category deleted successfully'));
});
