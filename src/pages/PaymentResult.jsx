import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, CircleAlert, LoaderCircle, RotateCw, XCircle } from "lucide-react";
import OrderTracker from "../components/OrderTracker";
import Page from "../components/Page";
import { useCart } from "../hooks/useCart";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";
import {
  newPaymentIdempotencyKey,
  findPaymentAttemptBySession,
  readPaymentAttempt,
  removePaymentAttempt,
  savePaymentAttempt,
} from "../utils/paymentFlow";

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export default function PaymentResult({ outcome = "success" }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { clearCart } = useCart();
  const sessionId = searchParams.get("session_id") || "";
  const paymentId = searchParams.get("payment_id") || "";
  const attempt = useMemo(
    () => readPaymentAttempt(paymentId) || findPaymentAttemptBySession(sessionId),
    [paymentId, sessionId]
  );
  const resourceType = searchParams.get("type") || attempt?.resourceType || "";
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(sessionId) || Boolean(outcome === "cancelled" && attempt?.cancelToken));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const fetchSessionStatus = useCallback(async () => {
    let result;
    for (let attemptNumber = 0; attemptNumber < 4; attemptNumber += 1) {
      const response = await apiRequest(`/payment/session/${encodeURIComponent(sessionId)}`);
      result = response.data;
      if (result.payment.status !== "Pending") break;
      if (attemptNumber < 3) await wait(1200);
    }
    return result;
  }, [sessionId]);

  useEffect(() => {
    if (outcome !== "cancelled") return undefined;
    let active = true;
    async function recordCancellation() {
      if (!attempt?.cancelToken) return;
      try {
        const response = await apiRequest("/payment/cancel-checkout-session", {
          method: "POST",
          body: { paymentId: attempt.paymentId, cancelToken: attempt.cancelToken },
        });
        if (active) setPayment({ payment: { ...response.data, amount: attempt.amount }, booking: null, order: null });
      } catch (requestError) {
        if (active) {
          setError(requestError.message);
          if (attempt.sessionId) {
            try {
              const statusResponse = await apiRequest(`/payment/session/${encodeURIComponent(attempt.sessionId)}`);
              if (active) setPayment(statusResponse.data);
            } catch (statusError) {
              if (active) setError(statusError.message);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void recordCancellation();
    return () => {
      active = false;
    };
  }, [attempt, outcome]);

  useEffect(() => {
    if (outcome === "cancelled" || !sessionId) return undefined;
    let active = true;
    fetchSessionStatus()
      .then((result) => {
        if (!active) return;
        setPayment(result);
        if (result.payment.status === "Paid") {
          removePaymentAttempt(result.payment.id);
          if (result.order) clearCart();
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clearCart, fetchSessionStatus, outcome, sessionId]);

  async function verify() {
    if (!sessionId) return;
    setError("");
    setLoading(true);
    try {
      const result = await fetchSessionStatus();
      setPayment(result);
      if (result.payment.status === "Paid") {
        removePaymentAttempt(result.payment.id);
        if (result.order) clearCart();
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function retryPayment() {
    if (!attempt) {
      navigate(resourceType === "reservation" ? "/reservations" : "/checkout");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let response;
      if (attempt.resourceType === "reservation") {
        response = await apiRequest("/payment/create-checkout-session", {
          method: "POST",
          headers: { "Idempotency-Key": newPaymentIdempotencyKey() },
          body: { bookingId: attempt.bookingId, paymentToken: attempt.paymentToken },
        });
      } else {
        response = await apiRequest("/payments/create-order", {
          method: "POST",
          headers: { "Idempotency-Key": newPaymentIdempotencyKey() },
          body: { orderId: attempt.orderId, phone: attempt.phone },
        });
      }
      const nextAttempt = savePaymentAttempt(response.data, attempt);
      window.location.assign(nextAttempt.checkoutUrl);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const status = payment?.payment?.status || payment?.status || "";
  const paid = status === "Paid";
  const failed = !paid && (outcome === "failed" || status === "Failed");
  const cancelled = !paid && !failed && (outcome === "cancelled" || status === "Cancelled" || status === "Expired");
  const waiting = !paid && !cancelled && !failed;
  const heading = paid ? "Payment Successful" : cancelled ? "Payment Cancelled" : failed ? "Payment Failed" : "Payment Status";
  const Icon = paid ? CheckCircle2 : cancelled ? XCircle : failed ? CircleAlert : LoaderCircle;
  const isOrder = Boolean(payment?.order || resourceType === "order");
  const bookingBackPath = isOrder ? "/checkout" : "/reservations";
  const returnPath = failed ? bookingBackPath : "/";
  const returnLabel = failed
    ? (isOrder ? "Return to Checkout" : "Return to Booking Page")
    : "Return to Restaurant Homepage";
  const failureMessage =
    error ||
    payment?.payment?.failureReason ||
    "Stripe did not confirm this payment. No successful payment has been recorded.";

  return (
    <Page title={heading}>
      <section className="min-h-[75vh] bg-white px-5 pt-32 pb-20 text-neutral-900 md:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="rounded-xl border border-neutral-200 bg-white p-7 text-center shadow-sm sm:p-10">
            <Icon className={`mx-auto ${paid ? "text-emerald-700" : failed ? "text-red-700" : cancelled ? "text-neutral-500" : "animate-spin text-amber-600"}`} size={42} />
            <p className="mt-5 text-[0.68rem] font-semibold tracking-[0.24em] text-amber-700 uppercase">Stripe Sandbox · Test Mode</p>
            <h1 className="mt-3 font-serif text-4xl md:text-5xl">{loading ? "Verifying payment…" : heading}</h1>
            <p className="mt-4 text-sm leading-relaxed text-neutral-600">
              {loading
                ? "We are checking the payment status directly with Stripe. Do not retry while verification is in progress."
                : paid
                  ? (payment?.booking
                      ? "Booking Confirmation: Stripe has verified your test payment and confirmed your booking receipt."
                      : "Order Confirmation: Stripe has verified your test payment.")
                  : cancelled
                    ? (isOrder
                        ? "The Checkout session was cancelled. Your order remains unpaid."
                        : "The Checkout session was cancelled. Your booking remains unpaid.")
                    : failed
                      ? failureMessage
                      : "Payment is not confirmed yet. You can refresh the status or retry shortly."}
            </p>

            {payment?.booking || payment?.order ? (
              <div className="mt-7 rounded-lg border border-neutral-200 bg-neutral-50/70 p-5 text-left text-sm">
                <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-neutral-500 uppercase">
                  {paid ? (payment.booking ? "Booking Confirmation" : "Order Confirmation") : "Payment Details"}
                </p>
                {payment.booking ? (
                  <>
                    <p><span className="text-neutral-500">Restaurant:</span> <strong>{payment.booking.restaurantName || "LUMIÈRE"}</strong></p>
                    <p className="mt-2"><span className="text-neutral-500">Booking ID:</span> <strong className="font-mono">{payment.booking.referenceId}</strong></p>
                    <p className="mt-2"><span className="text-neutral-500">Email:</span> {payment.booking.email}</p>
                    <p className="mt-2"><span className="text-neutral-500">Reservation:</span> {payment.booking.tableTypeName} · {payment.booking.numberOfGuests} guests</p>
                    <p className="mt-2"><span className="text-neutral-500">Date &amp; time:</span> {new Date(payment.booking.reservationDate).toLocaleDateString("en-IN")} · {payment.booking.reservationTime}</p>
                  </>
                ) : (
                  <>
                    <p><span className="text-neutral-500">Restaurant:</span> <strong>{payment.order.restaurantName || "LUMIÈRE"}</strong></p>
                    <p className="mt-2"><span className="text-neutral-500">Order number:</span> <strong className="font-mono">{payment.order.orderNumber}</strong></p>
                    <p className="mt-2"><span className="text-neutral-500">Email:</span> {payment.order.email}</p>
                    <p className="mt-2"><span className="text-neutral-500">Items:</span> {payment.order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</p>
                  </>
                )}
                <p className="mt-2"><span className="text-neutral-500">Payment status:</span> <strong>{paid ? "Paid" : status || "Pending"}</strong></p>
                {payment.payment.paymentMethod ? (
                  <p className="mt-2"><span className="text-neutral-500">Payment method:</span> {payment.payment.paymentMethod}</p>
                ) : null}
                <p className="mt-2"><span className="text-neutral-500">{paid ? "Amount Paid:" : "Amount:"}</span> <strong>{formatPrice(payment.payment.amount)}</strong> ({payment.payment.currency || "INR"})</p>
                {paid && payment.payment.stripePaymentIntentId ? (
                  <p className="mt-2 break-all"><span className="text-neutral-500">Transaction ID:</span> <span className="font-mono">{payment.payment.stripePaymentIntentId}</span></p>
                ) : null}
              </div>
            ) : null}

            {paid && payment?.order ? (
              <div className="mt-5 text-left">
                <OrderTracker order={payment.order} onRefresh={() => void verify()} refreshing={loading} />
              </div>
            ) : null}

            {(error && !failed) || (!sessionId && outcome === "success"
              ? "The Stripe Checkout Session reference is missing. Check your payment status or contact the restaurant."
              : "") ? (
              <p className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                {error || "The Stripe Checkout Session reference is missing. Check your payment status or contact the restaurant."}
              </p>
            ) : null}

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
              {!loading && !paid && !waiting ? (
                <button type="button" onClick={() => void retryPayment()} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-900 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:bg-neutral-800 disabled:opacity-60">
                  <RotateCw size={15} /> {busy ? "Preparing…" : "Retry Payment"}
                </button>
              ) : null}
              {!loading && waiting ? (
                <button type="button" onClick={() => void verify()} className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-900 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-neutral-900 uppercase transition hover:bg-neutral-900 hover:text-white">
                  <RotateCw size={15} /> Refresh status
                </button>
              ) : null}
              {paid && payment?.order ? (
                <Link
                  to={`/track-order?orderNumber=${encodeURIComponent(payment.order.orderNumber)}&phone=${encodeURIComponent(payment.order.phone || attempt?.phone || "")}`}
                  className="inline-flex items-center justify-center rounded-lg bg-neutral-900 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-white uppercase transition hover:bg-neutral-800"
                >
                  Track Order Live
                </Link>
              ) : null}
              {paid ? (
                <Link to="/account" className="inline-flex items-center justify-center rounded-lg border border-neutral-300 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-neutral-900 uppercase transition hover:border-neutral-900">
                  View in Account
                </Link>
              ) : null}
              <Link to={returnPath} className="inline-flex items-center justify-center rounded-lg border border-neutral-900 px-5 py-3 text-xs font-semibold tracking-[0.16em] text-neutral-900 uppercase transition hover:bg-neutral-900 hover:text-white">
                {returnLabel}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}
