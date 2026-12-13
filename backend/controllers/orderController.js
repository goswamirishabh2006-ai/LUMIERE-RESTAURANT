import { Order } from "../models/Order.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";
import { canAccessOrder, createPricedOrder } from "../utils/placeOrder.js";
import { prepareOrderEmail } from "../utils/notifications.js";
import { phoneDigits } from "../utils/phone.js";

export const createOrder = asyncHandler(async (req, res) => {
  const { order, reused } = await createPricedOrder({
    body: req.body,
    user: req.user,
    idempotencyKey: req.get("Idempotency-Key"),
    paymentMethod: req.body.paymentMethod,
  });
  if (!reused) prepareOrderEmail(order);
  const message =
    order.paymentMethod === "Online"
      ? "Order saved. Complete payment through /api/payments/create-order. It is not paid yet."
      : "Order received. Payment is still pending until the restaurant records it.";
  sendSuccess(res, reused ? "Existing order returned" : message, { order }, reused ? 200 : 201);
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = { user: req.user._id };
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  sendSuccess(res, "Your orders", { orders, page, limit, total });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !canAccessOrder(req, order)) throw new AppError("Order not found", 404);
  sendSuccess(res, "Order", { order });
});

export const trackOrder = asyncHandler(async (req, res) => {
  const orderNumber = String(req.query.orderNumber || "").trim().toUpperCase();
  const phone = phoneDigits(req.query.phone || "");
  if (!orderNumber) throw new AppError("Enter your order number", 400);

  const order = await Order.findOne({ orderNumber });
  if (!order) throw new AppError("Order not found", 404);

  const isAdmin = req.role === "admin";
  const isOwner = req.user && order.user && String(order.user) === String(req.user._id);
  const matchesPhone = phone && phone === phoneDigits(order.phone);
  if (!isAdmin && !isOwner && !matchesPhone) {
    throw new AppError("Order not found for those details", 404);
  }

  sendSuccess(res, "Order tracking", { order });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || !canAccessOrder(req, order)) throw new AppError("Order not found", 404);
  if (order.orderStatus === "Cancelled") throw new AppError("Order is already cancelled", 409);
  if (order.orderStatus === "Completed") throw new AppError("A completed order cannot be cancelled", 400);

  const customerCancellable = ["Pending", "Confirmed"];
  if (req.role !== "admin" && !customerCancellable.includes(order.orderStatus)) {
    throw new AppError("This order is already in the kitchen and can no longer be cancelled online", 400);
  }

  order.orderStatus = "Cancelled";
  await order.save();
  const message =
    order.paymentStatus === "Paid"
      ? "Order cancelled. The payment is still captured and needs an admin refund."
      : "Order cancelled";
  sendSuccess(res, message, { order });
});
