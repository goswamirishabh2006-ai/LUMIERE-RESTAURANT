import assert from "node:assert/strict";
import test from "node:test";
import { resolveMongoUri } from "../config/db.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-that-is-long-enough-32";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.STRIPE_SECRET_KEY = "sk_test_lumiere_sandbox_secret";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_lumiere_secret";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.TAX_PERCENT = "5";
process.env.BCRYPT_ROUNDS = "4";
process.env.PORT = "5000";
process.env.RESERVATION_TABLE_OPTIONS = JSON.stringify([
  { id: "two_seater", name: "2-Seater", capacity: 2, price: 2100 },
  { id: "four_seater", name: "4-Seater", capacity: 4, price: 2100 },
]);

let request;
let mongoose;
let app;
let Admin;
let hashPassword;
let setStripeClientForTests;
let memory;

const stripeSessions = new Map();
const stripeSessionCalls = [];
let stripeSessionCount = 0;
const stripeClient = {
  checkout: {
    sessions: {
      create: async (params, options) => {
        stripeSessionCalls.push({ params, options });
        stripeSessionCount += 1;
        const amount = params.line_items.reduce(
          (sum, item) => sum + item.price_data.unit_amount * item.quantity,
          0
        );
        const session = {
          id: `cs_test_lumiere_${stripeSessionCount}`,
          livemode: false,
          currency: params.line_items[0].price_data.currency,
          amount_total: amount,
          amount_subtotal: amount,
          status: "open",
          payment_status: "unpaid",
          payment_intent: null,
          customer: null,
          url: `https://checkout.stripe.com/c/pay/cs_test_lumiere_${stripeSessionCount}`,
          metadata: params.metadata,
          client_reference_id: params.client_reference_id,
        };
        stripeSessions.set(session.id, session);
        return { ...session };
      },
      retrieve: async (sessionId) => {
        const session = stripeSessions.get(sessionId);
        if (!session) throw new Error("Stripe session not found");
        return { ...session };
      },
      expire: async (sessionId) => {
        const session = stripeSessions.get(sessionId);
        if (!session) throw new Error("Stripe session not found");
        session.status = "expired";
        session.url = null;
        return { ...session };
      },
    },
  },
  webhooks: {
    constructEvent: (payload, signature, secret) => {
      if (signature !== "stripe-test-signature" || secret !== process.env.STRIPE_WEBHOOK_SECRET) {
        throw new Error("Invalid signature");
      }
      return JSON.parse(payload.toString("utf8"));
    },
  },
  refunds: {
    create: async (params, options) => ({
      id: `re_test_${stripeSessionCount}`,
      amount: params.amount,
      status: "succeeded",
      idempotencyKey: options.idempotencyKey,
    }),
  },
};

function tomorrow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((part) => part.type === type).value;
  const utc = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))));
  utc.setUTCDate(utc.getUTCDate() + 1);
  return utc.toISOString().slice(0, 10);
}

test("selects only the MongoDB URI for the active environment", () => {
  assert.equal(
    resolveMongoUri({ NODE_ENV: "development", MONGODB_URI_DEVELOPMENT: "mongodb://development" }),
    "mongodb://development"
  );
  assert.equal(
    resolveMongoUri({ NODE_ENV: "production", MONGODB_URI_PRODUCTION: "mongodb://production" }),
    "mongodb://production"
  );
  assert.throws(
    () => resolveMongoUri({ NODE_ENV: "production", MONGODB_URI_DEVELOPMENT: "mongodb://development" }),
    /MONGODB_URI_PRODUCTION/
  );
});

test.before(async () => {
  const memoryModule = await import("mongodb-memory-server");
  const supertest = await import("supertest");
  mongoose = (await import("mongoose")).default;
  request = supertest.default;
  const serverModule = await import("../server.js");
  app = serverModule.app;
  Admin = (await import("../models/Admin.js")).Admin;
  hashPassword = (await import("../utils/password.js")).hashPassword;
  setStripeClientForTests = (await import("../config/stripe.js")).setStripeClientForTests;

  memory = await memoryModule.MongoMemoryServer.create();
  await mongoose.connect(memory.getUri(), { dbName: "lumiere_restaurant" });
  setStripeClientForTests(stripeClient);
});

test.after(async () => {
  await mongoose.disconnect();
  if (memory) await memory.stop();
});

test("health reports the database and does not leak secrets", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, "ok");
  assert.equal(response.body.data.database, "connected");
  assert.equal(response.body.data.environment, "test");
  assert.equal(mongoose.connection.name, "lumiere_restaurant");
  assert.equal(JSON.stringify(response.body).includes("lumiere_sandbox_secret"), false);
});

test("authentication, profile, logout, and admin protection", async () => {
  const registered = await request(app).post("/api/auth/register").send({
    name: "Asha Menon",
    email: "asha@lumiere.test",
    phone: "9876543210",
    password: "Tableguest1",
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.data.account.passwordHash, undefined);
  assert.equal(registered.body.data.account.role, "customer");
  const token = registered.body.data.token;

  const login = await request(app).post("/api/auth/login").send({
    email: "asha@lumiere.test",
    password: "wrong-password",
  });
  assert.equal(login.status, 401);

  const profile = await request(app).get("/api/auth/profile").set("Authorization", `Bearer ${token}`);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.account.email, "asha@lumiere.test");

  const updated = await request(app)
    .put("/api/auth/profile")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Asha M." });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.account.name, "Asha M.");

  const changed = await request(app)
    .put("/api/auth/change-password")
    .set("Authorization", `Bearer ${token}`)
    .send({ currentPassword: "Tableguest1", newPassword: "Tableguest2" });
  assert.equal(changed.status, 200);
  const nextToken = changed.body.data.token;

  const oldToken = await request(app).get("/api/auth/profile").set("Authorization", `Bearer ${token}`);
  assert.equal(oldToken.status, 401);

  const loggedOut = await request(app).post("/api/auth/logout").set("Authorization", `Bearer ${nextToken}`);
  assert.equal(loggedOut.status, 200);
  const afterLogout = await request(app).get("/api/auth/profile").set("Authorization", `Bearer ${nextToken}`);
  assert.equal(afterLogout.status, 401);

  const noAdminRoute = await request(app).post("/api/auth/admin/register").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  assert.equal(noAdminRoute.status, 404);

  await Admin.create({
    name: "Restaurant Admin",
    email: "admin@lumiere.test",
    passwordHash: await hashPassword("Adminpass1"),
    role: "admin",
  });
  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.data.account.role, "admin");
  assert.equal(adminLogin.body.data.account.passwordHash, undefined);

  const userAgain = await request(app).post("/api/auth/login").send({
    email: "asha@lumiere.test",
    password: "Tableguest2",
  });
  const userToken = userAgain.body.data.token;
  const forbidden = await request(app).get("/api/admin/dashboard").set("Authorization", `Bearer ${userToken}`);
  assert.equal(forbidden.status, 403);
  const dashboard = await request(app)
    .get("/api/admin/dashboard")
    .set("Authorization", `Bearer ${adminLogin.body.data.token}`);
  assert.equal(dashboard.status, 200);
  assert.equal(typeof dashboard.body.data.verifiedRevenue, "number");

  const setCookie = adminLogin.headers["set-cookie"].find((cookie) => cookie.startsWith("lumiere_admin="));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const adminCookie = setCookie.split(";")[0];
  const cookieDashboard = await request(app).get("/api/admin/dashboard").set("Cookie", adminCookie);
  assert.equal(cookieDashboard.status, 200);
  const cookieLogout = await request(app).post("/api/auth/logout").set("Cookie", adminCookie);
  assert.equal(cookieLogout.status, 200);
  assert.match(cookieLogout.headers["set-cookie"][0], /lumiere_admin=;/);
  const expiredCookie = await request(app).get("/api/auth/profile").set("Cookie", adminCookie);
  assert.equal(expiredCookie.status, 401);
});

test("restaurant menu, offline orders, reservations, and customer forms remain functional", async () => {
  const { seedSiteContent } = await import("../services/siteContentSeed.js");
  await seedSiteContent();
  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  const userLogin = await request(app).post("/api/auth/login").send({
    email: "asha@lumiere.test",
    password: "Tableguest2",
  });
  const adminToken = adminLogin.body.data.token;
  const userToken = userLogin.body.data.token;
  const menu = await request(app).get("/api/menu/fire-grilled-ribeye");
  assert.equal(menu.status, 200);

  const offlineOrder = await request(app).post("/api/orders")
    .set("Authorization", `Bearer ${userToken}`)
    .send({
      customerName: "Asha Menon",
      phone: "9876543210",
      orderType: "Dine In",
      paymentMethod: "Pay at Restaurant",
      totalAmount: 1,
      items: [{ menuItemId: menu.body.data.item._id, quantity: 1, price: 1 }],
    });
  assert.equal(offlineOrder.status, 201);
  assert.equal(offlineOrder.body.data.order.subtotal, menu.body.data.item.price);
  assert.equal(offlineOrder.body.data.order.totalAmount > offlineOrder.body.data.order.subtotal, true);
  const orderList = await request(app).get("/api/orders/my-orders").set("Authorization", `Bearer ${userToken}`);
  assert.equal(orderList.body.data.orders.some((order) => order._id === offlineOrder.body.data.order._id), true);

  const invalidBooking = await request(app).post("/api/reservations/checkout").send({
    name: "Asha Menon",
    email: "asha@lumiere.test",
    phone: "9876543210",
    date: "2020-01-01",
    time: "19:00",
    guests: 2,
    tableTypeId: "two_seater",
  });
  assert.equal(invalidBooking.status, 400);
  const booking = await request(app).post("/api/reservations/checkout").send({
    name: "Asha Menon",
    email: "asha@lumiere.test",
    phone: "9876543210",
    date: tomorrow(),
    time: "19:00",
    guests: 2,
    tableTypeId: "two_seater",
    amount: 1,
  });
  assert.equal(booking.status, 201);
  assert.equal(booking.body.data.reservation.paymentAmount, 2100);
  assert.equal(booking.body.data.reservation.paymentStatus, "Pending");

  const message = await request(app).post("/api/contact").send({
    name: "Asha Menon",
    email: "asha@lumiere.test",
    subject: "Private dining",
    message: "We would like to ask about a quiet table for a birthday.",
  });
  assert.equal(message.status, 201);
  const updatedMessage = await request(app).put(`/api/contact/${message.body.data.message._id}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "Read" });
  assert.equal(updatedMessage.body.data.message.status, "Read");

  const subscription = await request(app).post("/api/newsletter/subscribe").send({ email: "customer-forms@lumiere.test" });
  assert.equal(subscription.status, 201);
  const duplicateSubscription = await request(app).post("/api/newsletter/subscribe")
    .send({ email: "customer-forms@lumiere.test" });
  assert.equal(duplicateSubscription.status, 409);

  const review = await request(app).post("/api/reviews").set("Authorization", `Bearer ${userToken}`).send({
    rating: 5,
    review: "The service was thoughtful and every course arrived at the perfect pace.",
  });
  assert.equal(review.status, 201);
  assert.equal(review.body.data.review.isApproved, false);
  const approvedReview = await request(app).put(`/api/admin/reviews/${review.body.data.review._id}/approve`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(approvedReview.status, 200);
});

test("Stripe Test Checkout verifies reservation payments and handles webhook replay", async () => {
  const { Payment } = await import("../models/Payment.js");
  const { Reservation } = await import("../models/Reservation.js");
  const { WebhookEvent } = await import("../models/WebhookEvent.js");
  const bookingResponse = await request(app).post("/api/reservations/checkout").send({
    name: "Stripe Booking Guest",
    email: "stripe-booking@lumiere.test",
    phone: "9000000011",
    date: tomorrow(),
    time: "19:30",
    guests: 2,
    tableTypeId: "two_seater",
    amount: 1,
  });
  assert.equal(bookingResponse.status, 201);
  assert.equal(bookingResponse.body.data.paymentSummary.currency, "INR");
  assert.equal(bookingResponse.body.data.paymentSummary.finalAmount, 2100);
  const { reservation, paymentToken } = bookingResponse.body.data;

  const denied = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "booking-invalid-token")
    .send({ bookingId: reservation._id, paymentToken: "0".repeat(64) });
  assert.equal(denied.status, 404);

  const created = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "booking-stripe-session-01")
    .send({ bookingId: reservation._id, paymentToken });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.testMode, true);
  assert.equal(created.body.data.amount, 2100);
  assert.equal(created.body.data.currency, "INR");
  assert.match(created.body.data.checkoutUrl, /^https:\/\/checkout\.stripe\.com\//);
  assert.equal(stripeSessionCalls.at(-1).params.line_items[0].price_data.unit_amount, 210000);
  assert.deepEqual(stripeSessionCalls.at(-1).params.allowed_payment_method_types, ["card", "link", "upi"]);
  assert.equal(stripeSessionCalls.at(-1).params.customer_email, "stripe-booking@lumiere.test");

  const repeat = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "booking-stripe-session-02")
    .send({ bookingId: reservation._id, paymentToken });
  assert.equal(repeat.status, 201);
  assert.equal(repeat.body.data.sessionId, created.body.data.sessionId);
  assert.equal(stripeSessionCalls.filter(({ params }) => params.client_reference_id === reservation._id).length, 1);

  const session = stripeSessions.get(created.body.data.sessionId);
  session.status = "complete";
  session.payment_status = "paid";
  session.payment_intent = session.id.replace("cs_test", "pi_test");
  session.customer = session.id.replace("cs_test", "cus_test");
  session.url = null;
  const event = {
    id: "evt_reservation_paid_test",
    type: "checkout.session.completed",
    livemode: false,
    data: { object: { ...session } },
  };
  const payload = JSON.stringify(event);
  const invalidSignature = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "invalid")
    .send(payload);
  assert.equal(invalidSignature.status, 400);

  const webhook = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "stripe-test-signature")
    .send(payload);
  assert.equal(webhook.status, 200);
  const replay = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "stripe-test-signature")
    .send(payload);
  assert.equal(replay.status, 200);
  assert.equal(await WebhookEvent.countDocuments({ eventId: event.id }), 1);

  const verified = await request(app).get(`/api/payment/session/${created.body.data.sessionId}`);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.data.payment.status, "Paid");
  assert.equal(verified.body.data.payment.stripePaymentIntentId, session.payment_intent);
  assert.equal(verified.body.data.booking.restaurantName, "LUMIÈRE");
  const duplicateVerification = await request(app).get(`/api/payment/session/${created.body.data.sessionId}`);
  assert.equal(duplicateVerification.status, 200);
  assert.equal(duplicateVerification.body.data.payment.status, "Paid");
  const storedPayment = await Payment.findById(created.body.data.paymentId);
  assert.equal(storedPayment.status, "Paid");
  assert.equal(storedPayment.reservation.toString(), reservation._id);
  assert.equal(storedPayment.amount, 2100);
  const storedReservation = await Reservation.findById(reservation._id);
  assert.equal(storedReservation.paymentStatus, "Paid");
  assert.equal(storedReservation.stripeCheckoutSessionId, session.id);

  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  const confirmation = await request(app).put(`/api/reservations/${reservation._id}/status`)
    .set("Authorization", `Bearer ${adminLogin.body.data.token}`)
    .send({ status: "Confirmed" });
  assert.equal(confirmation.status, 200);
  assert.equal(confirmation.body.data.reservation.status, "Confirmed");
});

test("Stripe order payments support failure, cancellation, expiry, and test-only refunds", async () => {
  const { Payment } = await import("../models/Payment.js");
  const { Order } = await import("../models/Order.js");
  const { Reservation } = await import("../models/Reservation.js");
  const { seedSiteContent } = await import("../services/siteContentSeed.js");
  await seedSiteContent();
  const menuResponse = await request(app).get("/api/menu/fire-grilled-ribeye");
  const menuItemId = menuResponse.body.data.item._id;

  const orderResponse = await request(app).post("/api/payments/create-order")
    .set("Idempotency-Key", "stripe-order-failure-01")
    .send({
      customerName: "Stripe Order Guest",
      email: "stripe-order@lumiere.test",
      phone: "9000000012",
      orderType: "Takeaway",
      items: [{ menuItemId, quantity: 2, price: 1 }],
    });
  assert.equal(orderResponse.status, 201);
  assert.equal(orderResponse.body.data.order.totalAmount, Number((menuResponse.body.data.item.price * 2 * 1.05).toFixed(2)));
  assert.equal(orderResponse.body.data.order.email, "stripe-order@lumiere.test");
  const failedPayment = await Payment.findById(orderResponse.body.data.paymentId);
  const failEvent = {
    id: "evt_order_failed_test",
    type: "payment_intent.payment_failed",
    livemode: false,
    data: {
      object: {
        object: "payment_intent",
        id: orderResponse.body.data.sessionId.replace("cs_test", "pi_test"),
        metadata: { paymentId: String(failedPayment._id) },
        last_payment_error: { message: "Test card declined" },
      },
    },
  };
  const failed = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "stripe-test-signature")
    .send(JSON.stringify(failEvent));
  assert.equal(failed.status, 200);
  const updatedPayment = await Payment.findById(failedPayment._id);
  assert.equal(updatedPayment.status, "Failed");
  assert.equal(updatedPayment.failureReason, "Test card declined");
  const failedStatus = await request(app).get(`/api/payment/session/${orderResponse.body.data.sessionId}`);
  assert.equal(failedStatus.status, 200);
  assert.equal(failedStatus.body.data.payment.status, "Failed");
  assert.equal(failedStatus.body.data.payment.failureReason, "Test card declined");
  const updatedOrder = await Order.findById(orderResponse.body.data.resourceId);
  assert.equal(updatedOrder.paymentStatus, "Failed");

  const paidOrderResponse = await request(app).post("/api/payments/create-order")
    .set("Idempotency-Key", "stripe-order-paid-01")
    .send({
      customerName: "Paid Stripe Guest",
      email: "paid-stripe@lumiere.test",
      phone: "9000000015",
      orderType: "Takeaway",
      items: [{ menuItemId, quantity: 1 }],
    });
  const paidSession = stripeSessions.get(paidOrderResponse.body.data.sessionId);
  paidSession.status = "complete";
  paidSession.payment_status = "paid";
  paidSession.payment_intent = paidSession.id.replace("cs_test", "pi_test");
  paidSession.customer = paidSession.id.replace("cs_test", "cus_test");
  paidSession.url = null;
  const paidEvent = {
    id: "evt_order_paid_test",
    type: "checkout.session.completed",
    livemode: false,
    data: { object: { ...paidSession } },
  };
  const paidWebhook = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "stripe-test-signature")
    .send(JSON.stringify(paidEvent));
  assert.equal(paidWebhook.status, 200);
  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  const testRefund = await request(app)
    .post(`/api/admin/payments/${paidOrderResponse.body.data.paymentId}/refund`)
    .set("Authorization", `Bearer ${adminLogin.body.data.token}`);
  assert.equal(testRefund.status, 200);
  assert.equal(testRefund.body.data.payment.status, "Refunded");
  assert.equal(testRefund.body.data.payment.stripeRefundId.startsWith("re_test_"), true);

  const cancelledBooking = await request(app).post("/api/reservations/checkout").send({
    name: "Cancel Guest",
    email: "cancel@lumiere.test",
    phone: "9000000013",
    date: tomorrow(),
    time: "20:00",
    guests: 2,
    tableTypeId: "two_seater",
  });
  const cancellation = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "stripe-cancel-session-01")
    .send({
      bookingId: cancelledBooking.body.data.reservation._id,
      paymentToken: cancelledBooking.body.data.paymentToken,
    });
  const cancelled = await request(app).post("/api/payment/cancel-checkout-session").send({
    paymentId: cancellation.body.data.paymentId,
    cancelToken: cancellation.body.data.cancelToken,
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, "Cancelled");
  const cancelledReservation = await request(app).get(
    `/api/reservations/${cancelledBooking.body.data.reservation._id}`
  );
  assert.equal(cancelledReservation.status, 401);
  const storedCancelled = await Payment.findById(cancellation.body.data.paymentId);
  assert.equal(storedCancelled.status, "Cancelled");
  const cancelledBookingRecord = await Reservation.findById(cancelledBooking.body.data.reservation._id);
  assert.equal(cancelledBookingRecord.paymentStatus, "Cancelled");

  const expiredBooking = await request(app).post("/api/reservations/checkout").send({
    name: "Expired Guest",
    email: "expired@lumiere.test",
    phone: "9000000014",
    date: tomorrow(),
    time: "20:30",
    guests: 2,
    tableTypeId: "two_seater",
  });
  const expiredCheckout = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "stripe-expired-session-01")
    .send({
      bookingId: expiredBooking.body.data.reservation._id,
      paymentToken: expiredBooking.body.data.paymentToken,
    });
  const expiredSession = stripeSessions.get(expiredCheckout.body.data.sessionId);
  expiredSession.status = "expired";
  expiredSession.url = null;
  const expiredEvent = {
    id: "evt_checkout_expired_test",
    type: "checkout.session.expired",
    livemode: false,
    data: { object: { ...expiredSession } },
  };
  const expiredWebhook = await request(app).post("/api/payment/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", "stripe-test-signature")
    .send(JSON.stringify(expiredEvent));
  assert.equal(expiredWebhook.status, 200);
  assert.equal((await Payment.findById(expiredCheckout.body.data.paymentId)).status, "Expired");

  const adaptiveBooking = await request(app).post("/api/reservations/checkout").send({
    name: "Adaptive Currency Guest",
    email: "adaptive@lumiere.test",
    phone: "9000000016",
    date: tomorrow(),
    time: "21:00",
    guests: 2,
    tableTypeId: "two_seater",
  });
  const adaptiveCheckout = await request(app).post("/api/payment/create-checkout-session")
    .set("Idempotency-Key", "stripe-adaptive-session-01")
    .send({
      bookingId: adaptiveBooking.body.data.reservation._id,
      paymentToken: adaptiveBooking.body.data.paymentToken,
    });
  const adaptiveSession = stripeSessions.get(adaptiveCheckout.body.data.sessionId);
  adaptiveSession.status = "complete";
  adaptiveSession.payment_status = "paid";
  adaptiveSession.payment_intent = adaptiveSession.id.replace("cs_test", "pi_test");
  adaptiveSession.customer = adaptiveSession.id.replace("cs_test", "cus_test");
  adaptiveSession.url = null;
  adaptiveSession.currency = "usd";
  adaptiveSession.amount_total = 2500;
  adaptiveSession.currency_conversion = {
    source_currency: "inr",
    amount_total: 210000,
    amount_subtotal: 210000,
    fx_rate: "0.0119",
  };
  const adaptiveVerified = await request(app).get(`/api/payment/session/${adaptiveCheckout.body.data.sessionId}`);
  assert.equal(adaptiveVerified.status, 200);
  assert.equal(adaptiveVerified.body.data.payment.status, "Paid");
  assert.equal(adaptiveVerified.body.data.payment.amount, 2100);

  const liveKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_live_not_allowed";
  try {
    const liveAttempt = await request(app).get(`/api/payment/session/${expiredSession.id}`);
    assert.equal(liveAttempt.status, 503);
  } finally {
    process.env.STRIPE_SECRET_KEY = liveKey;
  }
});

test("public site content endpoint serves seeded content and seed preserves existing edits", async () => {
  const { SiteContent } = await import("../models/SiteContent.js");
  const { MenuItem } = await import("../models/MenuItem.js");
  const { seedSiteContent } = await import("../services/siteContentSeed.js");
  const { menuItems: seedMenuItems } = await import("../../src/data/menu.js");

  await SiteContent.deleteMany({});
  await MenuItem.deleteMany({});

  const notSeeded = await request(app).get("/api/site-content");
  assert.equal(notSeeded.status, 503);

  const firstSeed = await seedSiteContent();
  assert.equal(firstSeed.contentInserted, true);
  assert.equal(firstSeed.menuInserted, seedMenuItems.length);

  await SiteContent.updateOne({ key: "primary" }, { $set: { "restaurant.name": "Existing restaurant content" } });
  await MenuItem.updateOne({ slug: "classic-bruschetta" }, { $set: { price: 777 } });

  const secondSeed = await seedSiteContent();
  assert.equal(secondSeed.contentInserted, false);
  assert.equal(secondSeed.menuInserted, 0);

  const response = await request(app).get("/api/site-content");
  assert.equal(response.status, 200);
  assert.equal(response.body.data.restaurant.name, "Existing restaurant content");
  assert.equal(response.body.data.categories.length > 0, true);
  assert.equal(response.body.data.galleryImages.length > 0, true);
  assert.equal(response.body.data.testimonials.length > 0, true);
  assert.equal(response.body.data.menuItems.find((item) => item.slug === "classic-bruschetta").price, 777);

  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  const adminToken = adminLogin.body.data.token;
  const currentContent = await request(app)
    .get("/api/admin/site-content")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(currentContent.status, 200);
  const update = {
    restaurant: { ...currentContent.body.data.content.restaurant, name: "Updated from admin" },
    galleryImages: currentContent.body.data.content.galleryImages,
    testimonials: currentContent.body.data.content.testimonials,
    categories: currentContent.body.data.content.categories,
    photographyNote: currentContent.body.data.content.photographyNote,
  };
  const updatedContent = await request(app)
    .put("/api/admin/site-content")
    .set("Authorization", `Bearer ${adminToken}`)
    .send(update);
  assert.equal(updatedContent.status, 200);
  assert.equal(updatedContent.body.data.content.restaurant.name, "Updated from admin");

  const invalidUpdate = await request(app)
    .put("/api/admin/site-content")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...update, galleryImages: [{ src: "javascript:alert(1)", alt: "unsafe", caption: "unsafe", span: "wide" }] });
  assert.equal(invalidUpdate.status, 400);
  const publicUpdated = await request(app).get("/api/site-content");
  assert.equal(publicUpdated.body.data.restaurant.name, "Updated from admin");
});

test("complete workflow: table availability, duplicate prevention, cancellation, offers, order tracking, payments history, and admin ops", async () => {
  const { seedSiteContent } = await import("../services/siteContentSeed.js");
  await seedSiteContent();

  const userLogin = await request(app).post("/api/auth/login").send({
    email: "asha@lumiere.test",
    password: "Tableguest2",
  });
  const userToken = userLogin.body.data.token;

  const adminLogin = await request(app).post("/api/auth/admin/login").send({
    email: "admin@lumiere.test",
    password: "Adminpass1",
  });
  const adminToken = adminLogin.body.data.token;

  const savedEnvOptions = process.env.RESERVATION_TABLE_OPTIONS;
  delete process.env.RESERVATION_TABLE_OPTIONS;
  try {
    const slotDate = tomorrow();
    const slotTime = "18:30";
    const availBefore = await request(app).get(`/api/reservations/availability?date=${slotDate}&time=${slotTime}&guests=2`);
    assert.equal(availBefore.status, 200);
    assert.equal(availBefore.body.data.tables.length >= 7, true);
    const windowTable = availBefore.body.data.tables.find((t) => t.tableCode === "T1");
    assert.equal(windowTable.available, true);

    const booked = await request(app)
      .post("/api/reservations/checkout")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Asha Menon",
        email: "asha@lumiere.test",
        phone: "9876543210",
        date: slotDate,
        time: slotTime,
        guests: 2,
        tableId: windowTable.tableId,
        tableTypeId: windowTable.id,
        notes: "Anniversary dinner",
      });
    assert.equal(booked.status, 201);
    const bookingId = booked.body.data.reservation._id;
    const referenceId = booked.body.data.reservation.referenceId;
    assert.match(referenceId, /^LUM-/);

    // Duplicate table booking prevention for another customer
    const dupTable = await request(app).post("/api/reservations/checkout").send({
      name: "Second Guest",
      email: "second@lumiere.test",
      phone: "9988776655",
      date: slotDate,
      time: slotTime,
      guests: 2,
      tableId: windowTable.tableId,
      tableTypeId: windowTable.id,
    });
    assert.equal(dupTable.status, 409);

    // Duplicate customer booking prevention for same date/time on a different table
    const t2 = availBefore.body.data.tables.find((t) => t.tableCode === "T2");
    const dupCustomer = await request(app).post("/api/reservations/checkout").send({
      name: "Asha Menon",
      email: "asha@lumiere.test",
      phone: "9876543210",
      date: slotDate,
      time: slotTime,
      guests: 2,
      tableId: t2.tableId,
      tableTypeId: t2.id,
    });
    assert.equal(dupCustomer.status, 409);

    // Customer reservation history & guest lookup
    const myRes = await request(app).get("/api/reservations/my-reservations").set("Authorization", `Bearer ${userToken}`);
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data.reservations.some((r) => r._id === bookingId), true);

    const lookup = await request(app).get(`/api/reservations/lookup?referenceId=${referenceId}&email=asha@lumiere.test`);
    assert.equal(lookup.status, 200);
    assert.equal(lookup.body.data.reservation.referenceId, referenceId);

    // Cancel reservation & verify slot becomes available again
    const cancelled = await request(app)
      .put(`/api/reservations/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({});
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.data.reservation.status, "Cancelled");

    const availAfter = await request(app).get(`/api/reservations/availability?date=${slotDate}&time=${slotTime}&guests=2`);
    const t1After = availAfter.body.data.tables.find((t) => t.tableCode === "T1");
    assert.equal(t1After.available, true);
  } finally {
    process.env.RESERVATION_TABLE_OPTIONS = savedEnvOptions;
  }

  // Offers & promo code validation + order tracking + payment history
  const offersRes = await request(app).get("/api/offers");
  assert.equal(offersRes.status, 200);
  assert.equal(offersRes.body.data.offers.some((o) => o.code === "LUMIERE10"), true);

  const validatePromo = await request(app).post("/api/offers/validate").send({ code: "LUMIERE10", subtotal: 2000 });
  assert.equal(validatePromo.status, 200);
  assert.equal(validatePromo.body.data.discountAmount, 200);

  const ribeye = await request(app).get("/api/menu/fire-grilled-ribeye");
  const itemId = ribeye.body.data.item._id;
  const orderCheckout = await request(app)
    .post("/api/payments/create-order")
    .set("Authorization", `Bearer ${userToken}`)
    .set("Idempotency-Key", "workflow-promo-order-01")
    .send({
      customerName: "Asha Menon",
      email: "asha@lumiere.test",
      phone: "9876543210",
      orderType: "Delivery",
      deliveryAddress: "18 Marine Drive Promenade, Mumbai",
      promoCode: "LUMIERE10",
      items: [{ menuItemId: itemId, quantity: 3 }],
    });
  assert.equal(orderCheckout.status, 201);
  assert.equal(orderCheckout.body.data.order.promoCode, "LUMIERE10");
  assert.equal(orderCheckout.body.data.order.discountAmount > 0, true);

  // Track order live & verify admin status update propagates
  const orderNum = orderCheckout.body.data.order.orderNumber;
  const orderId = orderCheckout.body.data.order.id;
  const adminOrderUpdate = await request(app)
    .put(`/api/admin/orders/${orderId}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ orderStatus: "Preparing" });
  assert.equal(adminOrderUpdate.status, 200);

  const tracked = await request(app).get(`/api/orders/track?orderNumber=${orderNum}&phone=9876543210`);
  assert.equal(tracked.status, 200);
  assert.equal(tracked.body.data.order.orderStatus, "Preparing");

  // Customer payment history
  const myPayments = await request(app).get("/api/payments/my-payments").set("Authorization", `Bearer ${userToken}`);
  assert.equal(myPayments.status, 200);
  assert.equal(myPayments.body.data.payments.length >= 1, true);

  // Admin Categories, Tables, Offers, Settings, Customers, Reviews
  const catCreate = await request(app)
    .post("/api/admin/categories")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ label: "Chef Tasting", slug: "tasting", displayOrder: 7 });
  assert.equal(catCreate.status, 201);

  const tableCreate = await request(app)
    .post("/api/admin/tables")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ tableCode: "T99", name: "Garden Gazebo", capacity: 4, price: 2500, zone: "Terrace" });
  assert.equal(tableCreate.status, 201);

  const settingsRes = await request(app)
    .put("/api/admin/settings")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ taxPercent: 5, acceptReservations: true, acceptOnlineOrders: true });
  assert.equal(settingsRes.status, 200);

  const usersRes = await request(app).get("/api/admin/users").set("Authorization", `Bearer ${adminToken}`);
  assert.equal(usersRes.status, 200);
  const ashaUser = usersRes.body.data.users.find((u) => u.email === "asha@lumiere.test");
  assert.equal(typeof ashaUser.orderCount, "number");
  const updatedUser = await request(app)
    .put(`/api/admin/users/${ashaUser._id}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ notes: "VIP window guest" });
  assert.equal(updatedUser.status, 200);
  assert.equal(updatedUser.body.data.user.notes, "VIP window guest");
});
