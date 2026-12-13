import { MenuItem } from "../models/MenuItem.js";
import { Offer } from "../models/Offer.js";
import { Order, createOrderNumber } from "../models/Order.js";
import { Settings } from "../models/Settings.js";
import { computeOfferDiscount } from "../controllers/offerController.js";
import { AppError } from "./AppError.js";
import { MAX_ITEM_QUANTITY } from "./constants.js";
import { paiseToRupees, rupeesToPaise, taxPercent } from "./money.js";
import { phoneDigits } from "./phone.js";

export function assertFulfillment(orderType, paymentMethod, deliveryAddress) {
  if (!orderType || !paymentMethod) {
    throw new AppError("Order type and payment method are required", 400);
  }
  if (orderType === "Delivery") {
    if (paymentMethod === "Pay at Restaurant") {
      throw new AppError("Delivery orders cannot be paid at the restaurant", 400);
    }
    if (!deliveryAddress || String(deliveryAddress).trim().length < 8) {
      throw new AppError("Enter a delivery address of at least 8 characters", 400);
    }
  } else if (paymentMethod === "Cash on Delivery") {
    throw new AppError("Cash on delivery is only available for delivery orders", 400);
  }
}

export async function priceItems(rawItems, { promoCode = "", orderType = "Takeaway" } = {}) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError("Add at least one menu item", 400);
  }
  const merged = new Map();
  for (const item of rawItems) {
    const id = String(item.menuItemId || item.menuItem || "");
    if (!id) throw new AppError("Each item needs a menu item id", 400);
    const quantity = Number(item.quantity);
    merged.set(id, (merged.get(id) || 0) + quantity);
  }
  if (merged.size > 30) throw new AppError("An order can include at most 30 different items", 400);
  for (const quantity of merged.values()) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      throw new AppError("Each item quantity must be a whole number from 1 to 20", 400);
    }
  }

  const menus = await MenuItem.find({ _id: { $in: [...merged.keys()] } });
  if (menus.length !== merged.size) {
    throw new AppError("One or more menu items were not found", 400);
  }

  let settings = null;
  if (process.env.NODE_ENV !== "test") {
    settings = await Settings.findOne({ key: "primary" }).lean();
    if (settings && settings.acceptOnlineOrders === false) {
      throw new AppError("Online food ordering is currently paused. Please contact the restaurant.", 503);
    }
  }

  const percent = settings?.taxPercent !== undefined ? Number(settings.taxPercent) : taxPercent();
  let subtotalPaise = 0;
  const items = menus.map((menu) => {
    if (!menu.isAvailable) throw new AppError(`${menu.name} is not available`, 400);
    const quantity = merged.get(String(menu._id));
    const unitPaise = rupeesToPaise(menu.price);
    const linePaise = unitPaise * quantity;
    subtotalPaise += linePaise;
    return {
      menuItem: menu._id,
      name: menu.name,
      price: paiseToRupees(unitPaise),
      quantity,
      lineTotal: paiseToRupees(linePaise),
    };
  });

  const subtotalRupees = paiseToRupees(subtotalPaise);
  let appliedCode = "";
  let discountPaise = 0;
  const normalizedCode = String(promoCode || "").trim().toUpperCase();
  if (normalizedCode) {
    const offer = await Offer.findOne({ code: normalizedCode });
    if (!offer) throw new AppError("Promo code not found", 400);
    const discountRupees = computeOfferDiscount(offer, subtotalRupees);
    discountPaise = rupeesToPaise(discountRupees);
    appliedCode = offer.code;
  }

  let deliveryFeePaise = 0;
  if (orderType === "Delivery" && settings && Number(settings.deliveryFee) > 0) {
    const threshold = Number(settings.freeDeliveryThreshold || 0);
    if (!threshold || subtotalRupees < threshold) {
      deliveryFeePaise = rupeesToPaise(settings.deliveryFee);
    }
  }

  const taxablePaise = Math.max(0, subtotalPaise - discountPaise);
  const taxPaise = Math.round((taxablePaise * percent) / 100);
  const totalPaise = taxablePaise + deliveryFeePaise + taxPaise;
  if (totalPaise < 100) throw new AppError("Order total must be at least ₹1", 400);

  return {
    items,
    subtotal: subtotalRupees,
    promoCode: appliedCode,
    discountAmount: paiseToRupees(discountPaise),
    deliveryFee: paiseToRupees(deliveryFeePaise),
    tax: paiseToRupees(taxPaise),
    taxPercent: percent,
    totalAmount: paiseToRupees(totalPaise),
  };
}

export async function createPricedOrder({ body, user, idempotencyKey, paymentMethod }) {
  assertFulfillment(body.orderType, paymentMethod, body.deliveryAddress);
  const phone = String(body.phone || "").trim();
  const scopedKey = idempotencyKey ? `${phoneDigits(phone)}:${idempotencyKey}` : undefined;
  if (scopedKey) {
    const existing = await Order.findOne({ idempotencyKey: scopedKey });
    if (existing) return { order: existing, reused: true };
  }

  const priced = await priceItems(body.items, {
    promoCode: body.promoCode,
    orderType: body.orderType,
  });
  try {
    const order = await Order.create({
      orderNumber: createOrderNumber(),
      idempotencyKey: scopedKey,
      user: user?.role === "customer" ? user._id : undefined,
      customerName: String(body.customerName).trim(),
      email: String(body.email || user?.email || "").trim().toLowerCase(),
      phone,
      items: priced.items,
      subtotal: priced.subtotal,
      promoCode: priced.promoCode,
      discountAmount: priced.discountAmount,
      deliveryFee: priced.deliveryFee,
      tax: priced.tax,
      taxPercent: priced.taxPercent,
      totalAmount: priced.totalAmount,
      orderType: body.orderType,
      deliveryAddress: body.orderType === "Delivery" ? String(body.deliveryAddress).trim() : "",
      paymentMethod,
    });
    return { order, reused: false };
  } catch (error) {
    if (error?.code === 11000 && scopedKey) {
      const existing = await Order.findOne({ idempotencyKey: scopedKey });
      if (existing) return { order: existing, reused: true };
    }
    throw error;
  }
}

export function canAccessOrder(req, order) {
  if (!order) return false;
  if (req.role === "admin") return true;
  if (req.user && order.user && String(order.user) === String(req.user._id)) return true;
  if (req.query.phone && phoneDigits(req.query.phone) === phoneDigits(order.phone)) return true;
  return false;
}
