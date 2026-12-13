import { Category } from "../models/Category.js";
import { ContactMessage } from "../models/ContactMessage.js";
import { MenuItem } from "../models/MenuItem.js";
import { Newsletter } from "../models/Newsletter.js";
import { Offer } from "../models/Offer.js";
import { Order } from "../models/Order.js";
import { Payment } from "../models/Payment.js";
import { Reservation } from "../models/Reservation.js";
import { Table } from "../models/Table.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";
import { rupeesToPaise } from "../utils/money.js";

async function verifiedRevenueRupees() {
  const [payments, reservations] = await Promise.all([
    Payment.find({ status: { $in: ["Paid", "Refunded"] }, verifiedAt: { $ne: null } }),
    Reservation.find({
      paymentStatus: "Paid",
      paymentMode: { $nin: ["stripe", "mock"] },
      paymentPaidAt: { $ne: null },
    }),
  ]);
  const orderPaymentPaise = payments.reduce((sum, payment) => {
    const captured = rupeesToPaise(payment.amount);
    const refunded = rupeesToPaise(payment.refundedAmount || 0);
    return sum + Math.max(0, captured - refunded);
  }, 0);
  const reservationPaymentPaise = reservations.reduce((sum, reservation) => sum + rupeesToPaise(reservation.paymentAmount), 0);
  const paise = orderPaymentPaise + reservationPaymentPaise;
  return paise / 100;
}

export const dashboard = asyncHandler(async (_req, res) => {
  const [
    totalOrders,
    verifiedRevenue,
    totalReservations,
    pendingReservations,
    confirmedReservations,
    totalMenuItems,
    totalCategories,
    totalTables,
    activeOffers,
    totalUsers,
    contactMessages,
    newsletterSubscribers,
    recentPayments,
    ordersByStatus,
  ] = await Promise.all([
    Order.countDocuments(),
    verifiedRevenueRupees(),
    Reservation.countDocuments(),
    Reservation.countDocuments({ status: "Pending" }),
    Reservation.countDocuments({ status: "Confirmed" }),
    MenuItem.countDocuments(),
    Category.countDocuments(),
    Table.countDocuments({ isActive: true }),
    Offer.countDocuments({ isActive: true }),
    User.countDocuments(),
    ContactMessage.countDocuments(),
    Newsletter.countDocuments({ isActive: true }),
    Payment.find().sort({ createdAt: -1 }).limit(10),
    Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
  ]);

  sendSuccess(res, "Dashboard", {
    totalOrders,
    verifiedRevenue,
    totalReservations,
    pendingReservations,
    confirmedReservations,
    totalMenuItems,
    totalCategories,
    totalTables,
    activeOffers,
    totalUsers,
    contactMessages,
    newsletterSubscribers,
    recentPayments,
    ordersByStatus,
  });
});

export const listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = {};
  if (req.query.orderStatus) filter.orderStatus = req.query.orderStatus;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  sendSuccess(res, "Orders", { orders, page, limit, total });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError("Order not found", 404);
  if (order.orderStatus === "Completed" && req.body.orderStatus !== "Completed") {
    throw new AppError("A completed order cannot change status", 400);
  }
  order.orderStatus = req.body.orderStatus;
  await order.save();
  sendSuccess(res, "Order status updated", { order });
});

export const orderStatistics = asyncHandler(async (_req, res) => {
  const [byStatus, byPayment, verifiedRevenue, totalOrders] = await Promise.all([
    Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
    Order.aggregate([{ $group: { _id: "$paymentStatus", count: { $sum: 1 } } }]),
    verifiedRevenueRupees(),
    Order.countDocuments(),
  ]);
  sendSuccess(res, "Order statistics", {
    totalOrders,
    verifiedRevenue,
    byStatus,
    byPayment,
  });
});

export const recordCounterPayment = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError("Order not found", 404);
  if (order.paymentMethod === "Online") {
    throw new AppError("Online payments can only be marked paid after Stripe verification", 400);
  }
  if (order.paymentStatus === "Refunded") throw new AppError("This payment is already refunded", 409);
  order.paymentStatus = req.body.paymentStatus;
  if (req.body.paymentStatus === "Paid" && order.orderStatus === "Pending") {
    order.orderStatus = "Confirmed";
  }
  await order.save();
  sendSuccess(res, "Counter payment updated. This is not Stripe revenue.", { order });
});

export const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const [payments, total] = await Promise.all([
    Payment.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(),
  ]);
  sendSuccess(res, "Payments", { payments, page, limit, total });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = {};
  if (req.query.q) {
    const term = String(req.query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: term, $options: "i" } },
      { email: { $regex: term, $options: "i" } },
      { phone: { $regex: term, $options: "i" } },
    ];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const emails = users.map((u) => u.email.toLowerCase());
  const [orderStats, reservationCounts] = await Promise.all([
    Order.aggregate([
      { $match: { user: { $in: userIds } } },
      { $group: { _id: "$user", count: { $sum: 1 }, spent: { $sum: "$totalAmount" } } },
    ]),
    Reservation.aggregate([
      { $match: { $or: [{ user: { $in: userIds } }, { email: { $in: emails } }] } },
      { $group: { _id: "$email", count: { $sum: 1 } } },
    ]),
  ]);

  const orderMap = Object.fromEntries(orderStats.map((s) => [String(s._id), s]));
  const resMap = Object.fromEntries(reservationCounts.map((r) => [String(r._id).toLowerCase(), r.count]));
  const enrichedUsers = users.map((u) => {
    const stats = orderMap[String(u._id)] || { count: 0, spent: 0 };
    return {
      ...u.toJSON(),
      orderCount: stats.count,
      totalSpent: stats.spent,
      reservationCount: resMap[u.email.toLowerCase()] || 0,
    };
  });

  sendSuccess(res, "Users", { users: enrichedUsers, page, limit, total });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError("Customer not found", 404);

  if (req.body.name !== undefined) user.name = String(req.body.name).trim();
  if (req.body.phone !== undefined) user.phone = String(req.body.phone).trim();
  if (req.body.notes !== undefined) user.notes = String(req.body.notes).trim().slice(0, 300);
  if (req.body.isActive !== undefined) {
    const nextActive = Boolean(req.body.isActive);
    if (!nextActive && user.isActive !== false) {
      user.tokenVersion += 1;
    }
    user.isActive = nextActive;
  }

  await user.save();
  sendSuccess(res, "Customer record updated", { user });
});
