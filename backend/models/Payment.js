import mongoose from "mongoose";
import { PAYMENT_STATUSES, REFUND_STATUSES } from "../utils/constants.js";

const refundSchema = new mongoose.Schema(
  {
    refundId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    reservation: { type: mongoose.Schema.Types.ObjectId, ref: "Reservation" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    idempotencyKey: { type: String, unique: true, sparse: true, maxlength: 120 },
    razorpayOrderId: { type: String, unique: true, sparse: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    razorpayRefundId: { type: String, default: "" },
    stripeCheckoutSessionId: { type: String, unique: true, sparse: true },
    stripePaymentIntentId: { type: String, unique: true, sparse: true },
    stripeCustomerId: { type: String, default: "" },
    stripeRefundId: { type: String, default: "" },
    cancelTokenHash: { type: String, default: "", select: false },
    paymentMode: { type: String, enum: ["stripe", "razorpay", "mock"], default: "stripe", index: true },
    paymentTokenHash: { type: String, default: "", select: false },
    amount: { type: Number, required: true, min: 1 },
    amountMinor: { type: Number, min: 1 },
    currency: { type: String, enum: ["INR"], default: "INR" },
    status: { type: String, enum: [...PAYMENT_STATUSES, "Cancelled", "Expired"], default: "Pending", index: true },
    paymentMethod: { type: String, default: "" },
    verifiedAt: { type: Date },
    refundedAmount: { type: Number, default: 0, min: 0 },
    refundStatus: { type: String, enum: REFUND_STATUSES, default: "None" },
    refunds: { type: [refundSchema], default: [] },
    failureReason: { type: String, default: "" },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ reservation: 1, status: 1, createdAt: -1 });
paymentSchema.index(
  { reservation: 1 },
  { unique: true, partialFilterExpression: { reservation: { $exists: true }, paymentMode: "stripe", status: "Pending" } }
);
paymentSchema.index(
  { order: 1 },
  { unique: true, partialFilterExpression: { order: { $exists: true }, paymentMode: "stripe", status: "Pending" } }
);

export const Payment = mongoose.model("Payment", paymentSchema);
