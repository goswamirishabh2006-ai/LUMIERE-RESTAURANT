import crypto from "crypto";
import mongoose from "mongoose";
import { getStripe, isStripeTestKeyConfigured, isStripeWebhookConfigured } from "../config/stripe.js";
import { Order } from "../models/Order.js";
import { Payment } from "../models/Payment.js";
import { Reservation } from "../models/Reservation.js";
import { WebhookEvent } from "../models/WebhookEvent.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";
import { paiseToRupees, rupeesToPaise } from "../utils/money.js";
import { phoneDigits } from "../utils/phone.js";
import { createPricedOrder } from "../utils/placeOrder.js";
import { prepareReservationEmail } from "../utils/notifications.js";

const STRIPE_CURRENCY = "inr";
const PAYMENT_METHOD_ALLOWLIST = ["card", "link", "upi"];

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function safeEqual(leftValue, rightValue) {
  const left = Buffer.from(String(leftValue));
  const right = Buffer.from(String(rightValue));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function frontendUrl() {
  const vercelOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "";
  const value = process.env.FRONTEND_URL || process.env.CLIENT_URL || vercelOrigin || "http://localhost:5173";
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AppError("FRONTEND_URL must be a valid absolute URL", 500);
  }
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new AppError("FRONTEND_URL must use HTTPS in production", 500);
  }
  return url.origin;
}

function requireStripeTestMode() {
  if (!isStripeTestKeyConfigured()) {
    throw new AppError("Stripe Test Mode is unavailable. Configure an sk_test_ secret key.", 503);
  }
}

function validateIdempotencyKey(value) {
  if (!value) return crypto.randomUUID();
  if (!/^[A-Za-z0-9._:-]{8,120}$/.test(value)) {
    throw new AppError("Invalid Idempotency-Key header", 400);
  }
  return value;
}

function sessionMetadata(payment, resourceType, resourceId) {
  return {
    paymentId: String(payment._id),
    resourceType,
    resourceId: String(resourceId),
  };
}

function stripeSessionParams({ payment, resource, resourceType, amountMinor, description, customerEmail, customerName }) {
  const url = frontendUrl();
  const resourceId = resource._id;
  const metadata = sessionMetadata(payment, resourceType, resourceId);
  const paymentId = String(payment._id);
  return {
    mode: "payment",
    ui_mode: "hosted_page",
    customer_creation: "always",
    customer_email: customerEmail,
    client_reference_id: String(resourceId),
    success_url: `${url}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${url}/payment/cancelled?type=${resourceType}&resource_id=${resourceId}&payment_id=${paymentId}`,
    allowed_payment_method_types: PAYMENT_METHOD_ALLOWLIST,
    line_items: [
      {
        price_data: {
          currency: STRIPE_CURRENCY,
          product_data: {
            name: resourceType === "reservation" ? "LUMIÈRE restaurant booking" : "LUMIÈRE restaurant order",
            description,
          },
          unit_amount: amountMinor,
        },
        quantity: 1,
      },
    ],
    metadata,
    payment_intent_data: {
      metadata,
    },
    ...(process.env.STRIPE_ADAPTIVE_PRICING === "true" ? { adaptive_pricing: { enabled: true } } : {}),
    ...(customerName ? { custom_text: { submit: { message: `Thank you, ${customerName}.` } } } : {}),
  };
}

function sessionSourceCurrency(session) {
  return String(session?.currency_conversion?.source_currency || session?.currency || "").toLowerCase();
}

function sessionSourceAmount(session) {
  return Number(session?.currency_conversion?.amount_total ?? session?.amount_total);
}

function assertTestSession(session, expectedAmount) {
  const validOpenUrl = session?.status !== "open" || String(session.url || "").startsWith("https://checkout.stripe.com/");
  if (
    !session ||
    session.livemode !== false ||
    !String(session.id || "").startsWith("cs_test_") ||
    sessionSourceCurrency(session) !== STRIPE_CURRENCY ||
    sessionSourceAmount(session) !== expectedAmount ||
    !validOpenUrl
  ) {
    throw new AppError("Stripe returned an unexpected or non-test checkout session", 502);
  }
}

function resourceFields(resourceType, resource) {
  if (resourceType === "reservation") {
    return {
      reservation: resource._id,
      ...(resource.user ? { user: resource.user } : {}),
      amount: resource.paymentAmount,
      amountMinor: rupeesToPaise(resource.paymentAmount),
      customerEmail: resource.email,
      customerName: resource.customerName,
      description: `${resource.tableTypeName} · ${resource.reservationDate.toISOString().slice(0, 10)} at ${resource.reservationTime} · ${resource.numberOfGuests} guests`,
    };
  }
  return {
    order: resource._id,
    user: resource.user,
    amount: resource.totalAmount,
    amountMinor: rupeesToPaise(resource.totalAmount),
    customerEmail: resource.email,
    customerName: resource.customerName,
    description: `Order ${resource.orderNumber} · ${resource.orderType}`,
  };
}

function getResourceId(payment) {
  return payment.reservation || payment.order;
}

async function updateResourcePayment(payment, status, details = {}) {
  if (payment.reservation) {
    const update = { paymentStatus: status };
    if (details.sessionId) {
      update.stripeCheckoutSessionId = details.sessionId;
      update.paymentReference = details.sessionId;
    }
    if (details.paymentIntentId) update.stripePaymentIntentId = details.paymentIntentId;
    if (details.paymentMethod) update.paymentMethod = details.paymentMethod;
    if (details.failureReason) update.paymentFailureReason = details.failureReason.slice(0, 300);
    if (status === "Paid") {
      update.paymentPaidAt = new Date();
      update.paymentFailureReason = "";
    }
    if (status === "Pending") update.paymentFailureReason = "";
    const reservation = await Reservation.findById(payment.reservation);
    if (!reservation || reservation.paymentStatus === "Paid") return reservation;
    const saved = await Reservation.findOneAndUpdate(
      { _id: payment.reservation, paymentStatus: { $ne: "Paid" } },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (status === "Paid" && saved) prepareReservationEmail(saved);
    return saved;
  }

  if (payment.order) {
    const order = await Order.findById(payment.order);
    if (!order || order.paymentStatus === "Paid" || order.paymentStatus === "Refunded") return order;
    const update = { paymentStatus: status };
    if (status === "Paid" && order.orderStatus === "Pending") update.orderStatus = "Confirmed";
    return Order.findOneAndUpdate(
      { _id: payment.order, paymentStatus: { $nin: ["Paid", "Refunded"] } },
      { $set: update },
      { new: true, runValidators: true }
    );
  }
  throw new AppError("Stripe payment is not linked to an order or booking", 500);
}

async function updatePaymentStatus(payment, status, session = {}) {
  const current = await Payment.findById(payment._id);
  if (!current) throw new AppError("Payment record not found", 404);
  if (current.status === "Refunded") return current;
  if (current.status === "Paid") {
    if (status === "Paid" && (!session.paymentIntentId || current.stripePaymentIntentId === session.paymentIntentId)) {
      return current;
    }
    if (status !== "Paid") return current;
    throw new AppError("A different payment is already recorded for this checkout", 409);
  }

  const fields = { status };
  if (status === "Pending") fields.failureReason = "";
  if (session.paymentIntentId) fields.stripePaymentIntentId = session.paymentIntentId;
  if (session.customerId) fields.stripeCustomerId = session.customerId;
  if (session.paymentMethod) fields.paymentMethod = session.paymentMethod;
  if (session.failureReason) fields.failureReason = String(session.failureReason).slice(0, 300);
  if (status === "Paid") {
    fields.verifiedAt = new Date();
    fields.failureReason = "";
  }

  const updated = await Payment.findOneAndUpdate(
    { _id: current._id, status: { $nin: ["Paid", "Refunded"] } },
    { $set: fields },
    { new: true, runValidators: true }
  );
  const paymentAfterUpdate = updated || await Payment.findById(current._id);
  if (paymentAfterUpdate.status === status) {
    await updateResourcePayment(paymentAfterUpdate, status, {
      sessionId: session.sessionId || paymentAfterUpdate.stripeCheckoutSessionId,
      paymentIntentId: session.paymentIntentId || paymentAfterUpdate.stripePaymentIntentId,
      paymentMethod: session.paymentMethod,
      failureReason: session.failureReason,
    });
  }
  return paymentAfterUpdate;
}

function describeSessionPaymentMethod(session) {
  const pm = typeof session?.payment_intent === "object" ? session.payment_intent?.payment_method : null;
  if (!pm || typeof pm !== "object") return "Stripe Checkout";
  if (pm.type === "card" && pm.card) {
    const brand = String(pm.card.brand || "Card").toUpperCase();
    return pm.card.last4 ? `Card · ${brand} •••• ${pm.card.last4}` : `Card · ${brand}`;
  }
  if (pm.type === "upi") {
    return pm.upi?.vpa ? `UPI · ${pm.upi.vpa}` : "UPI";
  }
  if (pm.type === "link") return "Stripe Link";
  return pm.type ? String(pm.type).toUpperCase() : "Stripe Checkout";
}

async function applyCheckoutSession(payment, session) {
  if (session.livemode !== false) throw new AppError("Live Stripe events are disabled", 400);
  const expectedAmount = payment.amountMinor || rupeesToPaise(payment.amount);
  if (sessionSourceCurrency(session) !== STRIPE_CURRENCY || sessionSourceAmount(session) !== expectedAmount) {
    await updatePaymentStatus(payment, "Failed", {
      sessionId: session.id,
      failureReason: "Stripe amount or currency mismatch",
    });
    throw new AppError("Stripe payment amount does not match the stored amount", 400);
  }

  const paymentIntentId = typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
  const details = {
    sessionId: session.id,
    paymentIntentId,
    customerId,
    paymentMethod: describeSessionPaymentMethod(session),
  };

  if (session.payment_status === "paid") {
    return updatePaymentStatus(payment, "Paid", details);
  }
  if (session.status === "expired") {
    return updatePaymentStatus(payment, "Expired", details);
  }
  return payment;
}

function sessionResult(payment, session, cancelToken) {
  const resourceId = getResourceId(payment);
  return {
    paymentId: payment._id,
    sessionId: session.id,
    checkoutUrl: session.url,
    cancelToken,
    amount: payment.amount,
    currency: payment.currency,
    resourceType: payment.reservation ? "reservation" : "order",
    resourceId,
    testMode: true,
  };
}

async function openExistingSession(resourceType, resource, stripe) {
  const field = resourceType === "reservation" ? "reservation" : "order";
  const payment = await Payment.findOne({
    [field]: resource._id,
    paymentMode: "stripe",
    status: { $in: ["Pending", "Failed"] },
    stripeCheckoutSessionId: { $type: "string", $ne: "" },
  }).sort({ createdAt: -1 });
  if (!payment) return null;

  const session = await stripe.checkout.sessions.retrieve(payment.stripeCheckoutSessionId);
  assertTestSession(session, payment.amountMinor || rupeesToPaise(payment.amount));
  if (session.status === "open") {
    const cancelToken = crypto.randomBytes(32).toString("hex");
    await Payment.updateOne({ _id: payment._id }, { $set: { cancelTokenHash: hash(cancelToken) } });
    const activePayment = await updatePaymentStatus(payment, "Pending", { sessionId: session.id });
    return sessionResult(activePayment, session, cancelToken);
  }
  await applyCheckoutSession(payment, session);
  if (session.payment_status === "paid") {
    throw new AppError("This order or booking has already been paid", 409);
  }
  if (session.status === "complete") {
    throw new AppError("Payment is still processing. Check your payment status before retrying.", 409);
  }
  return null;
}

async function createCheckoutSession({ resource, resourceType, idempotencyKey, stripe }) {
  const fields = resourceFields(resourceType, resource);
  const field = resourceType === "reservation" ? "reservation" : "order";
  const completedPayment = await Payment.findOne({
    [field]: resource._id,
    paymentMode: "stripe",
    status: { $in: ["Paid", "Refunded"] },
  });
  if (completedPayment) throw new AppError("This order or booking already has a completed payment", 409);

  const existing = await openExistingSession(resourceType, resource, stripe);
  if (existing) return existing;

  if (resourceType === "reservation" && resource.paymentStatus === "Paid") {
    throw new AppError("This booking has already been paid", 409);
  }
  if (resourceType === "order" && ["Paid", "Refunded"].includes(resource.paymentStatus)) {
    throw new AppError("This order has already been paid", 409);
  }

  const key = validateIdempotencyKey(idempotencyKey);
  let payment = await Payment.findOne({ idempotencyKey: key });
  let cancelToken;
  if (payment) {
    if (String(getResourceId(payment)) !== String(resource._id)) {
      throw new AppError("This Idempotency-Key was already used for another checkout", 409);
    }
    if (payment.stripeCheckoutSessionId) {
      const session = await stripe.checkout.sessions.retrieve(payment.stripeCheckoutSessionId);
      assertTestSession(session, fields.amountMinor);
      if (session.status === "open") {
        const cancelToken = crypto.randomBytes(32).toString("hex");
        await Payment.updateOne({ _id: payment._id }, { $set: { cancelTokenHash: hash(cancelToken) } });
        const activePayment = await updatePaymentStatus(payment, "Pending", { sessionId: session.id });
        return sessionResult(activePayment, session, cancelToken);
      }
      await applyCheckoutSession(payment, session);
      throw new AppError("This checkout attempt is no longer open. Start a new attempt.", 409);
    }
  } else {
    cancelToken = crypto.randomBytes(32).toString("hex");
    try {
      payment = await Payment.create({
        ...fields,
        [resourceType === "reservation" ? "reservation" : "order"]: resource._id,
        paymentMode: "stripe",
        status: "Pending",
        currency: "INR",
        idempotencyKey: key,
        cancelTokenHash: hash(cancelToken),
      });
    } catch (error) {
      if (error?.code === 11000) {
        const activePayment = await openExistingSession(resourceType, resource, stripe);
        if (activePayment) return activePayment;
        const preparing = await Payment.findOne({ [field]: resource._id, paymentMode: "stripe", status: "Pending" });
        if (preparing) throw new AppError("Checkout is already being prepared. Retry in a moment.", 409);
      }
      throw error;
    }
  }

  cancelToken = cancelToken || crypto.randomBytes(32).toString("hex");
  await Payment.updateOne({ _id: payment._id }, { $set: { cancelTokenHash: hash(cancelToken) } });
  if (payment.status === "Pending") {
    await updateResourcePayment(payment, "Pending");
  } else {
    payment = await updatePaymentStatus(payment, "Pending");
  }

  let session;
  try {
    const params = stripeSessionParams({
      payment,
      resource,
      resourceType,
      amountMinor: fields.amountMinor,
      description: fields.description,
      customerEmail: fields.customerEmail,
      customerName: fields.customerName,
    });
    session = await stripe.checkout.sessions.create(params, {
      idempotencyKey: `lumiere-${resourceType}-${resource._id}-${key}`,
    });
    assertTestSession(session, fields.amountMinor);
  } catch (error) {
    await updatePaymentStatus(payment, "Failed", { failureReason: error.message });
    logger.error("Stripe Checkout Session creation failed", {
      paymentId: String(payment._id),
      message: error.message,
    });
    if (error instanceof AppError) throw error;
    if (error?.code === "more_permissions_required") {
      throw new AppError(
        "Stripe API key lacks required permissions. Use an sk_test_ secret key or enable Checkout Sessions Write permission.",
        502
      );
    }
    throw new AppError("Stripe could not create the hosted checkout session", 502);
  }

  if (session.id) payment.stripeCheckoutSessionId = session.id;
  if (typeof session.payment_intent === "string" && session.payment_intent) {
    payment.stripePaymentIntentId = session.payment_intent;
  }
  if (typeof session.customer === "string" && session.customer) {
    payment.stripeCustomerId = session.customer;
  }
  await payment.save();
  return sessionResult(payment, session, cancelToken);
}

function reservationSummary(reservation) {
  return {
    id: reservation._id,
    restaurantName: "LUMIÈRE",
    referenceId: reservation.referenceId,
    customerName: reservation.customerName,
    email: reservation.email,
    reservationDate: reservation.reservationDate,
    reservationTime: reservation.reservationTime,
    numberOfGuests: reservation.numberOfGuests,
    tableTypeName: reservation.tableTypeName,
    tableCode: reservation.tableCode || "",
    status: reservation.status,
    paymentAmount: reservation.paymentAmount,
    paymentStatus: reservation.paymentStatus,
  };
}

function orderSummary(order) {
  return {
    id: order._id,
    restaurantName: "LUMIÈRE",
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    email: order.email,
    phone: order.phone,
    orderType: order.orderType,
    orderStatus: order.orderStatus,
    items: order.items.map(({ name, quantity, lineTotal }) => ({ name, quantity, lineTotal })),
    subtotal: order.subtotal,
    discountAmount: order.discountAmount || 0,
    promoCode: order.promoCode || "",
    tax: order.tax,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
  };
}

function publicPaymentResult(payment, resource) {
  return {
    payment: {
      id: payment._id,
      status: payment.status,
      paymentMethod: payment.paymentMethod || "Stripe Checkout",
      amount: payment.amount,
      currency: payment.currency,
      failureReason: payment.failureReason || "",
      stripeCheckoutSessionId: payment.stripeCheckoutSessionId,
      stripePaymentIntentId: payment.stripePaymentIntentId,
      stripeCustomerId: payment.stripeCustomerId,
      createdAt: payment.createdAt,
      paidAt: payment.verifiedAt,
    },
    ...(payment.reservation ? { booking: reservationSummary(resource) } : { order: orderSummary(resource) }),
  };
}

export const createBookingCheckoutSession = asyncHandler(async (req, res) => {
  requireStripeTestMode();
  const bookingId = req.body.bookingId;
  const paymentToken = req.body.paymentToken;
  const reservation = await Reservation.findById(bookingId).select("+paymentTokenHash");
  if (!reservation || !safeEqual(reservation.paymentTokenHash || "", hash(paymentToken))) {
    throw new AppError("Booking not found or payment authorization is invalid", 404);
  }
  if (reservation.status === "Cancelled") throw new AppError("Cancelled bookings cannot be paid", 409);
  if (reservation.paymentStatus === "Paid") throw new AppError("This booking has already been paid", 409);
  const result = await createCheckoutSession({
    resource: reservation,
    resourceType: "reservation",
    idempotencyKey: req.get("Idempotency-Key"),
    stripe: getStripe(),
  });
  sendSuccess(res, "Stripe Test Checkout Session created", result, 201);
});

export const createOrderCheckoutSession = asyncHandler(async (req, res) => {
  requireStripeTestMode();
  let order;
  if (req.body.orderId) {
    order = await Order.findById(req.body.orderId);
    if (!order) throw new AppError("Order not found", 404);
    if (req.user && order.user && String(order.user) !== String(req.user._id)) {
      throw new AppError("Order not found", 404);
    }
    if (phoneDigits(req.body.phone) !== phoneDigits(order.phone)) {
      throw new AppError("Enter the phone number used for this order", 403);
    }
    if (order.paymentMethod !== "Online") throw new AppError("This order does not use online payment", 400);
  } else {
    if (!req.body.customerName || !req.body.phone || !req.body.orderType || !Array.isArray(req.body.items)) {
      throw new AppError("Provide an orderId or the full order details", 400);
    }
    const email = String(req.body.email || req.user?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      throw new AppError("Enter a valid email address for your receipt", 400);
    }
    const created = await createPricedOrder({
      body: { ...req.body, email, paymentMethod: "Online" },
      user: req.user,
      idempotencyKey: req.get("Idempotency-Key"),
      paymentMethod: "Online",
    });
    order = created.order;
  }

  const customerEmail = String(order.email || req.body.email || req.user?.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || customerEmail.length > 120) {
    throw new AppError("Enter a valid email address for your receipt", 400);
  }
  if (order.email !== customerEmail) {
    order.email = customerEmail;
    await order.save();
  }

  if (["Cancelled", "Completed"].includes(order.orderStatus)) {
    throw new AppError("This order can no longer be paid", 400);
  }
  const result = await createCheckoutSession({
    resource: order,
    resourceType: "order",
    idempotencyKey: req.get("Idempotency-Key"),
    stripe: getStripe(),
  });
  sendSuccess(res, "Stripe Test Checkout Session created", { ...result, order: orderSummary(order) }, 201);
});

export const getCheckoutSession = asyncHandler(async (req, res) => {
  requireStripeTestMode();
  const sessionId = req.params.sessionId;
  if (!sessionId.startsWith("cs_test_")) throw new AppError("Only Stripe Test Mode sessions are supported", 400);
  const stripe = getStripe();
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.payment_method"] });
  } catch (error) {
    logger.error("Stripe Checkout Session lookup failed", { message: error.message, sessionId });
    throw new AppError("Checkout status could not be retrieved from Stripe", 502);
  }
  const payment = await Payment.findOne({ stripeCheckoutSessionId: session.id, paymentMode: "stripe" });
  if (!payment) throw new AppError("Stripe Checkout Session is not linked to a local payment", 404);
  assertTestSession(session, payment.amountMinor || rupeesToPaise(payment.amount));
  await applyCheckoutSession(payment, session);
  const refreshed = await Payment.findById(payment._id);
  const resource = payment.reservation
    ? await Reservation.findById(payment.reservation)
    : await Order.findById(payment.order);
  if (!resource) throw new AppError("The booking or order for this payment no longer exists", 404);
  sendSuccess(res, "Stripe payment status retrieved", publicPaymentResult(refreshed, resource));
});

export const cancelCheckoutSession = asyncHandler(async (req, res) => {
  requireStripeTestMode();
  const payment = await Payment.findById(req.body.paymentId).select("+cancelTokenHash");
  if (!payment || payment.paymentMode !== "stripe") throw new AppError("Checkout attempt not found", 404);
  if (!safeEqual(payment.cancelTokenHash || "", hash(req.body.cancelToken))) {
    throw new AppError("Checkout cancellation is not authorized", 403);
  }
  if (payment.status === "Paid" || payment.status === "Refunded") {
    throw new AppError("A completed payment cannot be cancelled", 409);
  }

  if (!payment.stripeCheckoutSessionId) {
    const cancelled = await updatePaymentStatus(payment, "Cancelled");
    return sendSuccess(res, "Stripe checkout cancellation recorded", {
      paymentId: cancelled._id,
      status: cancelled.status,
      resourceType: payment.reservation ? "reservation" : "order",
      resourceId: getResourceId(payment),
    });
  }

  const stripe = getStripe();
  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(payment.stripeCheckoutSessionId);
    if (session.status === "open") {
      session = await stripe.checkout.sessions.expire(payment.stripeCheckoutSessionId);
    }
  } catch (error) {
    logger.error("Stripe Checkout Session cancellation failed", {
      paymentId: String(payment._id),
      message: error.message,
    });
    throw new AppError("Stripe could not cancel this checkout session", 502);
  }
  assertTestSession(session, payment.amountMinor || rupeesToPaise(payment.amount));
  await applyCheckoutSession(payment, session);
  if (session.status === "expired") await updatePaymentStatus(payment, "Cancelled", { sessionId: session.id });
  const refreshed = await Payment.findById(payment._id);
  sendSuccess(res, "Stripe checkout cancellation recorded", {
    paymentId: refreshed._id,
    status: refreshed.status,
    resourceType: payment.reservation ? "reservation" : "order",
    resourceId: getResourceId(payment),
  });
});

function stripeEventSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
  if (!isStripeWebhookConfigured()) {
    throw new AppError("Configure STRIPE_WEBHOOK_SECRET for Stripe webhook verification", 503);
  }
  return secret;
}

async function findPaymentForEvent(eventObject) {
  const paymentId = eventObject.metadata?.paymentId;
  if (paymentId && mongoose.isValidObjectId(paymentId)) {
    const payment = await Payment.findById(paymentId);
    if (payment) return payment;
  }
  if (eventObject.object === "checkout.session") {
    return Payment.findOne({ stripeCheckoutSessionId: eventObject.id, paymentMode: "stripe" });
  }
  if (eventObject.object === "payment_intent") {
    return Payment.findOne({ stripePaymentIntentId: eventObject.id, paymentMode: "stripe" });
  }
  return null;
}

export const stripeWebhook = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new AppError("Invalid Stripe webhook body", 400);
  requireStripeTestMode();
  const secret = stripeEventSecret();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, req.get("stripe-signature"), secret);
  } catch (error) {
    logger.warn("Stripe webhook signature verification failed", { message: error.message });
    throw new AppError("Invalid Stripe webhook signature", 400);
  }
  if (event.livemode !== false) throw new AppError("Live Stripe webhook events are disabled", 400);

  try {
    await WebhookEvent.create({ eventId: event.id, eventType: event.type });
  } catch (error) {
    if (error?.code === 11000) return sendSuccess(res, "Stripe webhook already processed");
    throw error;
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded" ||
      event.type === "checkout.session.expired" ||
      event.type === "checkout.session.async_payment_failed"
    ) {
      const session = event.data?.object;
      const payment = await findPaymentForEvent(session);
      if (!payment) throw new AppError("Payment record not found for Stripe Checkout Session", 404);
      if (event.type === "checkout.session.async_payment_failed") {
        await updatePaymentStatus(payment, "Failed", {
          sessionId: session.id,
          failureReason: "Stripe reports the asynchronous payment failed",
        });
      } else {
        await applyCheckoutSession(payment, session);
      }
    } else if (event.type === "payment_intent.payment_failed") {
      const intent = event.data?.object;
      const payment = await findPaymentForEvent(intent);
      if (!payment) throw new AppError("Payment record not found for Stripe PaymentIntent", 404);
      await updatePaymentStatus(payment, "Failed", {
        paymentIntentId: intent.id,
        failureReason: intent.last_payment_error?.message || "Payment failed at Stripe",
      });
    }
  } catch (error) {
    await WebhookEvent.deleteOne({ eventId: event.id });
    throw error;
  }
  sendSuccess(res, "Stripe webhook processed");
});

export const refundPayment = asyncHandler(async (req, res) => {
  requireStripeTestMode();
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new AppError("Payment not found", 404);
  if (payment.paymentMode !== "stripe" || payment.status !== "Paid" || !payment.stripePaymentIntentId) {
    throw new AppError("Only verified Stripe test payments can be refunded", 400);
  }

  const remainingPaise = rupeesToPaise(payment.amount - (payment.refundedAmount || 0));
  if (remainingPaise <= 0) throw new AppError("This payment has already been fully refunded", 400);
  const requestedPaise = req.body.amount ? rupeesToPaise(Number(req.body.amount)) : remainingPaise;
  if (!Number.isSafeInteger(requestedPaise) || requestedPaise < 1 || requestedPaise > remainingPaise) {
    throw new AppError("Refund amount exceeds the remaining payment balance", 400);
  }

  let refund;
  try {
    refund = await getStripe().refunds.create(
      {
        payment_intent: payment.stripePaymentIntentId,
        amount: requestedPaise,
        metadata: { paymentId: String(payment._id) },
      },
      { idempotencyKey: `lumiere-refund-${payment._id}-${payment.refundedAmount || 0}-${requestedPaise}` }
    );
  } catch (error) {
    logger.error("Stripe test refund failed", { paymentId: String(payment._id), message: error.message });
    throw new AppError("Stripe could not create this test refund", 502);
  }

  const amount = paiseToRupees(refund.amount);
  const status = refund.status === "succeeded" ? "processed" : refund.status || "pending";
  let updated = payment;
  if (!payment.refunds.some((item) => item.refundId === refund.id)) {
    updated = await Payment.findOneAndUpdate(
      { _id: payment._id, "refunds.refundId": { $ne: refund.id } },
      {
        $push: { refunds: { refundId: refund.id, amount, status } },
        ...(status === "processed" ? { $inc: { refundedAmount: amount } } : {}),
        $set: {
          stripeRefundId: refund.id,
          refundStatus: status === "processed" ? "Processed" : status === "failed" ? "Failed" : "Pending",
        },
      },
      { new: true }
    );
  }
  if (updated && rupeesToPaise(updated.refundedAmount) >= rupeesToPaise(updated.amount)) {
    updated.status = "Refunded";
    await updated.save();
    if (updated.order) await Order.findByIdAndUpdate(updated.order, { paymentStatus: "Refunded" });
    if (updated.reservation) await Reservation.findByIdAndUpdate(updated.reservation, { paymentStatus: "Refunded" });
  }
  sendSuccess(res, "Stripe test refund submitted", { payment: updated });
});

export const getMyPayments = asyncHandler(async (req, res) => {
  const [orders, reservations] = await Promise.all([
    Order.find({ user: req.user._id }).select("_id").lean(),
    Reservation.find({
      $or: [{ user: req.user._id }, { email: req.user.email.toLowerCase() }],
    }).select("_id").lean(),
  ]);
  const orderIds = orders.map((o) => o._id);
  const reservationIds = reservations.map((r) => r._id);

  const payments = await Payment.find({
    $or: [
      { user: req.user._id },
      ...(orderIds.length ? [{ order: { $in: orderIds } }] : []),
      ...(reservationIds.length ? [{ reservation: { $in: reservationIds } }] : []),
    ],
  })
    .populate("order", "orderNumber orderType orderStatus totalAmount")
    .populate("reservation", "referenceId reservationDate reservationTime tableTypeName status")
    .sort({ createdAt: -1 })
    .limit(100);

  sendSuccess(res, "Your payments", { payments });
});
