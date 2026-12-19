import mongoose from 'mongoose';

const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [40, 'SKU cannot exceed 40 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price cannot be negative'],
    },
    discountPrice: {
      type: Number,
      min: [0, 'Discount price cannot be negative'],
      default: null,
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      min: [0, 'Threshold cannot be negative'],
      default: 10,
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual('effectivePrice').get(function () {
  if (this.discountPrice !== null && this.discountPrice !== undefined && this.discountPrice < this.price) {
    return this.discountPrice;
  }
  return this.price;
});

productSchema.virtual('stockStatus').get(function () {
  if (this.stock <= 0) return 'OUT_OF_STOCK';
  if (this.stock <= this.lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
});

productSchema.pre('validate', function (next) {
  if (this.name && (!this.slug || this.isModified('name') || this.isModified('sku'))) {
    const suffix = (this.sku || Math.random().toString(36).slice(2, 6)).toLowerCase();
    this.slug = `${slugify(this.name)}-${slugify(suffix)}`;
  }
  next();
});

productSchema.index({ name: 'text', sku: 'text', brand: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
