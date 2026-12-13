const STORAGE_PREFIX = "lumiere-payment-attempt:";
const PENDING_BOOKING_KEY = "lumiere-pending-booking-checkout";

export function newPaymentIdempotencyKey() {
  return crypto.randomUUID();
}

export function savePendingBookingCheckout(payload) {
  sessionStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(payload));
  return payload;
}

export function readPendingBookingCheckout() {
  const value = sessionStorage.getItem(PENDING_BOOKING_KEY);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    sessionStorage.removeItem(PENDING_BOOKING_KEY);
    return null;
  }
}

export function clearPendingBookingCheckout() {
  sessionStorage.removeItem(PENDING_BOOKING_KEY);
}

export function savePaymentAttempt(attempt, details = {}) {
  const saved = { ...details, ...attempt };
  sessionStorage.setItem(`${STORAGE_PREFIX}${attempt.paymentId}`, JSON.stringify(saved));
  return saved;
}

export function readPaymentAttempt(paymentId) {
  if (!paymentId) return null;
  const value = sessionStorage.getItem(`${STORAGE_PREFIX}${paymentId}`);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    sessionStorage.removeItem(`${STORAGE_PREFIX}${paymentId}`);
    return null;
  }
}

export function findPaymentAttemptBySession(sessionId) {
  if (!sessionId) return null;
  for (let index = 0; index < sessionStorage.length; index += 1) {
    const key = sessionStorage.key(index);
    if (!key?.startsWith(STORAGE_PREFIX)) continue;
    try {
      const attempt = JSON.parse(sessionStorage.getItem(key));
      if (attempt.sessionId === sessionId) return attempt;
    } catch {
      sessionStorage.removeItem(key);
    }
  }
  return null;
}

export function removePaymentAttempt(paymentId) {
  if (paymentId) sessionStorage.removeItem(`${STORAGE_PREFIX}${paymentId}`);
}
