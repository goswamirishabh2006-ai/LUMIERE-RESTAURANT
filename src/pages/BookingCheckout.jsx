import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Calendar, Clock, CreditCard, Globe, Lock, Mail, ShieldCheck, Users } from "lucide-react";
import Page from "../components/Page";
import { useToast } from "../context/ToastContextValue";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";
import {
  clearPendingBookingCheckout,
  readPendingBookingCheckout,
  savePaymentAttempt,
} from "../utils/paymentFlow";

function formatBookingDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function BookingCheckout() {
  const location = useLocation();
  const { push } = useToast();
  const [booking] = useState(() => location.state?.booking || readPendingBookingCheckout());
  const [paymentsConfigured, setPaymentsConfigured] = useState(() => booking?.paymentsConfigured);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/reservations/table-options")
      .then(({ data }) => {
        if (active && typeof data?.paymentsConfigured === "boolean") {
          setPaymentsConfigured(data.paymentsConfigured);
        }
      })
      .catch(() => {
        // Keep initial snapshot if status check cannot reach server.
      });
    return () => {
      active = false;
    };
  }, []);

  const reservation = booking?.reservation;
  const paymentSummary = booking?.paymentSummary || {
    restaurantName: "LUMIÈRE",
    currency: "INR",
    currencySymbol: "₹",
    fixedAmount: reservation?.paymentAmount ?? 0,
    taxesAndFees: 0,
    finalAmount: reservation?.paymentAmount ?? 0,
  };

  async function handlePayNow() {
    if (!booking?.reservation?._id || !booking?.paymentToken) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await apiRequest("/payment/create-checkout-session", {
        method: "POST",
        headers: { "Idempotency-Key": booking.idempotencyKey },
        body: {
          bookingId: booking.reservation._id,
          paymentToken: booking.paymentToken,
        },
      });
      const attempt = savePaymentAttempt(response.data, {
        resourceType: "reservation",
        resourceId: booking.reservation._id,
        bookingId: booking.reservation._id,
        paymentToken: booking.paymentToken,
        bookingReference: booking.reservation.referenceId,
        customerName: booking.reservation.customerName,
      });
      clearPendingBookingCheckout();
      window.location.assign(attempt.checkoutUrl);
    } catch (requestError) {
      setError(requestError.message);
      push({ title: "Unable to open Stripe Checkout", message: requestError.message });
      setSubmitting(false);
    }
  }

  return (
    <Page title="Booking Checkout">
      <section className="min-h-screen bg-white px-5 pt-28 pb-20 text-neutral-900 md:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-6">
            <div>
              <Link
                to="/reservations"
                className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.14em] text-neutral-500 uppercase transition hover:text-neutral-900"
              >
                <ArrowLeft size={14} /> Back to reservations
              </Link>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <h1 className="font-serif text-3xl tracking-tight text-neutral-900 md:text-4xl">
                  {paymentSummary.restaurantName} · Booking Checkout
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[0.68rem] font-semibold tracking-[0.14em] text-amber-800 uppercase">
                  Stripe Sandbox · Test Mode
                </span>
              </div>
            </div>
            <p className="inline-flex items-center gap-2 text-xs text-neutral-500">
              <Lock size={14} className="text-neutral-700" /> Official Hosted Checkout (`checkout.stripe.com`)
            </p>
          </div>

          {!reservation ? (
            <div className="mt-10 rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
              <h2 className="font-serif text-3xl text-neutral-900">No pending booking selected</h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-neutral-600">
                Complete the table reservation form first to review your booking details and proceed to Stripe Checkout.
              </p>
              <Link
                to="/reservations"
                className="mt-6 inline-flex items-center justify-center rounded-lg bg-neutral-900 px-6 py-3 text-xs font-medium tracking-[0.16em] text-white uppercase transition hover:bg-neutral-800"
              >
                Reserve a table
              </Link>
            </div>
          ) : (
            <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr]">
              {/* Left Column: Booking Details & Currency Information */}
              <div className="space-y-6">
                <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
                    <div>
                      <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-neutral-500 uppercase">
                        01 · Booking details
                      </p>
                      <h2 className="mt-1 font-serif text-2xl text-neutral-900">{paymentSummary.restaurantName} Restaurant</h2>
                    </div>
                    <div className="text-right">
                      <p className="text-[0.68rem] tracking-[0.14em] text-neutral-500 uppercase">Booking ID</p>
                      <p className="font-mono text-sm font-semibold text-neutral-900">{reservation.referenceId}</p>
                    </div>
                  </div>

                  <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4 sm:col-span-2">
                      <dt className="flex items-center gap-2 text-xs font-medium text-neutral-500 uppercase">
                        <Mail size={14} /> Customer details
                      </dt>
                      <dd className="mt-2 font-medium text-neutral-900">{reservation.customerName}</dd>
                      <dd className="mt-0.5 text-neutral-600">{reservation.email}</dd>
                      <dd className="mt-0.5 text-neutral-600">{reservation.phone}</dd>
                    </div>

                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4">
                      <dt className="flex items-center gap-2 text-xs font-medium text-neutral-500 uppercase">
                        <Calendar size={14} /> Booking date
                      </dt>
                      <dd className="mt-2 font-medium text-neutral-900">
                        {formatBookingDate(reservation.reservationDate)}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4">
                      <dt className="flex items-center gap-2 text-xs font-medium text-neutral-500 uppercase">
                        <Clock size={14} /> Booking time
                      </dt>
                      <dd className="mt-2 font-medium text-neutral-900">{reservation.reservationTime}</dd>
                    </div>

                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4">
                      <dt className="flex items-center gap-2 text-xs font-medium text-neutral-500 uppercase">
                        <Users size={14} /> Number of guests
                      </dt>
                      <dd className="mt-2 font-medium text-neutral-900">
                        {reservation.numberOfGuests} {reservation.numberOfGuests === 1 ? "guest" : "guests"}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4">
                      <dt className="text-xs font-medium text-neutral-500 uppercase">Table selection</dt>
                      <dd className="mt-2 font-medium text-neutral-900">{reservation.tableTypeName}</dd>
                    </div>

                    {reservation.specialRequests ? (
                      <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-4 sm:col-span-2">
                        <dt className="text-xs font-medium text-neutral-500 uppercase">Special requests</dt>
                        <dd className="mt-2 text-neutral-700">{reservation.specialRequests}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-7">
                  <div className="flex items-start gap-3">
                    <Globe size={18} className="mt-0.5 shrink-0 text-neutral-700" />
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-900">
                        Currency information · {paymentSummary.currency} ({paymentSummary.currencySymbol})
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                        Default settlement currency is Indian Rupees (INR ₹) with a fixed backend-verified booking tariff.
                        If Stripe Adaptive Pricing is enabled on the connected Stripe account, eligible international cards
                        may display localized pricing (such as USD $) directly on Stripe’s hosted page.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Stripe Hosted Payment Checkout */}
              <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:sticky sm:top-24 sm:p-8">
                <p className="text-[0.68rem] font-semibold tracking-[0.2em] text-neutral-500 uppercase">
                  02 · Stripe payment checkout
                </p>
                <h2 className="mt-1 font-serif text-2xl text-neutral-900">Payment summary</h2>

                <div className="mt-6 space-y-3 border-y border-neutral-200 py-5 text-sm">
                  <div className="flex items-center justify-between text-neutral-600">
                    <span>Fixed booking amount</span>
                    <span className="font-medium text-neutral-900">{formatPrice(paymentSummary.fixedAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between text-neutral-600">
                    <span>Selected currency</span>
                    <span className="font-medium text-neutral-900">
                      {paymentSummary.currency} ({paymentSummary.currencySymbol})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-neutral-600">
                    <span>Applicable fees &amp; taxes</span>
                    <span className="font-medium text-neutral-900">
                      {paymentSummary.taxesAndFees > 0 ? formatPrice(paymentSummary.taxesAndFees) : "₹0 (Included)"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-neutral-200 pt-4 text-base font-semibold text-neutral-900">
                    <span>Final payable amount</span>
                    <span>{formatPrice(paymentSummary.finalAmount)}</span>
                  </div>
                </div>

                <div className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold text-neutral-900">
                    <CreditCard size={15} /> Accepted payment methods (Stripe Test Mode)
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                    Visa, Mastercard, American Express, Debit Cards, Stripe Link, and UPI are offered automatically when
                    supported by the connected Stripe account and test environment.
                  </p>
                </div>

                {paymentsConfigured === false ? (
                  <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800" role="status">
                    Your booking is saved in MongoDB. To open Stripe Hosted Checkout (`checkout.stripe.com`), set your{" "}
                    <code className="font-mono">STRIPE_SECRET_KEY=sk_test_...</code> in{" "}
                    <code className="font-mono">backend/.env</code>.
                  </p>
                ) : null}

                {error ? (
                  <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {error}
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={() => void handlePayNow()}
                  disabled={submitting}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-6 py-4 text-xs font-semibold tracking-[0.18em] text-white uppercase transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-60"
                >
                  <Lock size={14} />
                  {submitting ? "Redirecting to Stripe Checkout…" : `Pay Now · ${formatPrice(paymentSummary.finalAmount)}`}
                </button>

                <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-neutral-500">
                  <ShieldCheck size={15} className="mt-0.5 shrink-0 text-neutral-700" />
                  <span>
                    You will be redirected to Stripe’s official hosted page on{" "}
                    <strong className="font-medium text-neutral-700">checkout.stripe.com</strong>. Card numbers and CVV
                    are never handled or stored by LUMIÈRE.
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
