import crypto from "crypto";
import mongoose from "mongoose";
import { RESERVATION_STATUSES } from "../utils/constants.js";
import { kolkataToday } from "../utils/time.js";

const reservationSchema = new mongoose.Schema(
  {
    referenceId: { type: String, required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    customerName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    reservationDate: { type: Date, required: true, index: true },
    reservationTime: { type: String, required: true, trim: true },
    numberOfGuests: { type: Number, required: true, min: 1, max: 12 },
    specialRequests: { type: String, default: "", maxlength: 400 },
    status: { type: String, enum: RESERVATION_STATUSES, default: "Pending", index: true },
    paymentStatus: { type: String, enum: ["NotRequired", "Pending", "Paid", "Failed", "Refunded", "Cancelled", "Expired"], default: "NotRequired", index: true },
    paymentMode: { type: String, enum: ["", "mock", "razorpay", "stripe"], default: "" },
    paymentAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, default: "", trim: true },
    paymentReference: { type: String, default: "", trim: true },
    paymentFailureReason: { type: String, default: "", trim: true, maxlength: 300 },
    paymentPaidAt: { type: Date },
    table: { type: mongoose.Schema.Types.ObjectId, ref: "Table", index: true },
    tableCode: { type: String, default: "", trim: true },
    tableTypeId: { type: String, default: "", trim: true },
    tableTypeName: { type: String, default: "", trim: true },
    tableCapacity: { type: Number, min: 1, max: 12 },
    statusReason: { type: String, default: "", trim: true, maxlength: 300 },
    razorpayOrderId: { type: String, default: "", trim: true },
    razorpayPaymentId: { type: String, default: "", trim: true },
    stripeCheckoutSessionId: { type: String, default: "", trim: true },
    stripePaymentIntentId: { type: String, default: "", trim: true },
    paymentTokenHash: { type: String, select: false },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

reservationSchema.index({ reservationDate: 1, reservationTime: 1, status: 1 });
reservationSchema.index({ table: 1, reservationDate: 1, reservationTime: 1, status: 1 });
reservationSchema.index({ email: 1, createdAt: -1 });
reservationSchema.index({ razorpayOrderId: 1 }, { sparse: true });
reservationSchema.index({ razorpayPaymentId: 1 }, { sparse: true });
reservationSchema.index({ stripeCheckoutSessionId: 1 }, { sparse: true });
reservationSchema.index({ stripePaymentIntentId: 1 }, { sparse: true });

export function createReservationReference() {
  const date = kolkataToday().replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `LUM-${date}-${suffix}`;
}

export const Reservation = mongoose.model("Reservation", reservationSchema);
