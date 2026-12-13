import crypto from "crypto";
import mongoose from "mongoose";
import { ORDER_STATUSES, ORDER_TYPES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../utils/constants.js";

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: "" },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    items: { type: [orderItemSchema], validate: [(items) => items.length > 0, "An order needs at least one item"] },
    subtotal: { type: Number, required: true, min: 0 },
    promoCode: { type: String, default: "", trim: true, uppercase: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 1 },
    orderType: { type: String, enum: ORDER_TYPES, required: true },
    deliveryAddress: { type: String, default: "", maxlength: 300 },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "Pending", index: true },
    orderStatus: { type: String, enum: ORDER_STATUSES, default: "Pending", index: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });

export function createOrderNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `LM${stamp}${suffix}`.slice(0, 40);
}

export const Order = mongoose.model("Order", orderSchema);
