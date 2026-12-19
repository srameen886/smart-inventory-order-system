import mongoose from 'mongoose';

export const INVENTORY_CHANGE_TYPES = [
  'INITIAL',
  'RESTOCK',
  'ORDER_PLACED',
  'ORDER_CANCELLED',
  'MANUAL_ADJUSTMENT',
];

const inventoryLogSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productSnapshot: {
      name: { type: String, required: true },
      sku: { type: String, required: true },
    },
    changeType: {
      type: String,
      enum: INVENTORY_CHANGE_TYPES,
      required: true,
    },
    quantityChange: {
      type: Number,
      required: true,
    },
    previousStock: {
      type: Number,
      required: true,
    },
    newStock: {
      type: Number,
      required: true,
    },
    referenceOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    performedByName: {
      type: String,
      default: 'System',
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

inventoryLogSchema.index({ product: 1, createdAt: -1 });
inventoryLogSchema.index({ createdAt: -1 });

export const InventoryLog = mongoose.model('InventoryLog', inventoryLogSchema);
