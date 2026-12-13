import Stripe from "stripe";
import { AppError } from "../utils/AppError.js";

let testClient = null;

export function isStripeTestKeyConfigured() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  return (key.startsWith("sk_test_") || key.startsWith("rk_test_")) && !key.includes("your_") && key.length > 12;
}

export function isStripeWebhookConfigured() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
  return secret.startsWith("whsec_") && !secret.includes("your_");
}

export function setStripeClientForTests(client) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("A replacement Stripe client is only available when NODE_ENV=test");
  }
  testClient = client;
}

export function getStripe() {
  if (process.env.NODE_ENV === "test" && testClient) return testClient;
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!(key.startsWith("sk_test_") || key.startsWith("rk_test_")) || key.includes("your_") || key.length <= 12) {
    throw new AppError("Configure a valid Stripe Test Mode key (sk_test_… or rk_test_…)", 503);
  }
  return new Stripe(key);
}
