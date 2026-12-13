import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CreditCard, RotateCw } from "lucide-react";
import Field, { fieldClass } from "../components/Field";
import OrderTracker from "../components/OrderTracker";
import Page from "../components/Page";
import { useToast } from "../context/ToastContextValue";
import { useAuth } from "../hooks/useAuth";
import { ApiError, apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";
import { newPaymentIdempotencyKey, savePaymentAttempt } from "../utils/paymentFlow";

function mapValidationErrors(error) {
  if (!(error instanceof ApiError) || !error.validationErrors.length) return {};
  return Object.fromEntries(error.validationErrors.map(({ field, message }) => [field, message]));
}

function statusBadge(status) {
  if (["Paid", "Confirmed", "Completed", "Approved"].includes(status)) {
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }
  if (["Failed", "Cancelled", "Rejected", "Expired"].includes(status)) {
    return "border-red-300 bg-red-50 text-red-800";
  }
  return "border-amber-300 bg-amber-50 text-amber-800";
}

function AccountDashboard({ user, token, onUpdateProfile, onChangePassword, onLogout }) {
  const { push } = useToast();
  const [activeTab, setActiveTab] = useState("orders");
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");
  const [refreshingOrderId, setRefreshingOrderId] = useState("");
  const [retryingOrderId, setRetryingOrderId] = useState("");
  const [cancellingOrder, setCancellingOrder] = useState("");
  const [cancellingReservation, setCancellingReservation] = useState("");
  const [reviewForm, setReviewForm] = useState({ rating: "5", review: "" });
  const [reviewBusy, setReviewBusy] = useState(false);

  const [profile, setProfile] = useState({
    name: user.name || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileBusy, setProfileBusy] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const fetchActivity = useCallback(async () => {
    const headers = { Authorization: `Bearer ${token}` };
    const [ordersResponse, reservationsResponse, paymentsResponse, reviewsResponse] = await Promise.all([
      apiRequest("/orders/my-orders?limit=100", { headers }),
      apiRequest("/reservations/my-reservations?limit=100", { headers }),
      apiRequest("/payments/my-payments", { headers }),
      apiRequest("/reviews/my-reviews?limit=100", { headers }),
    ]);
    return {
      orders: ordersResponse.data.orders || [],
      reservations: reservationsResponse.data.reservations || [],
      payments: paymentsResponse.data.payments || [],
      reviews: reviewsResponse.data.reviews || [],
    };
  }, [token]);

  useEffect(() => {
    let active = true;
    fetchActivity()
      .then((activity) => {
        if (!active) return;
        setOrders(activity.orders);
        setReservations(activity.reservations);
        setPayments(activity.payments);
        setReviews(activity.reviews);
        setActivityError("");
      })
      .catch((error) => {
        if (active) setActivityError(error.message);
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchActivity]);

  async function refreshActivity() {
    try {
      const activity = await fetchActivity();
      setOrders(activity.orders);
      setReservations(activity.reservations);
      setPayments(activity.payments);
      setReviews(activity.reviews);
      setActivityError("");
    } catch (error) {
      setActivityError(error.message);
    }
  }

  async function refreshSingleOrder(orderId) {
    setRefreshingOrderId(orderId);
    try {
      const response = await apiRequest(`/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? response.data.order : o)));
    } catch (err) {
      setActivityError(err.message);
    } finally {
      setRefreshingOrderId("");
    }
  }

  async function retryOrderPayment(order) {
    setRetryingOrderId(order._id);
    setActivityError("");
    try {
      const response = await apiRequest("/payments/create-order", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Idempotency-Key": newPaymentIdempotencyKey(),
        },
        body: {
          orderId: order._id,
          phone: order.phone,
        },
      });
      const attempt = savePaymentAttempt(response.data, {
        resourceType: "order",
        resourceId: order._id,
        orderId: order._id,
        phone: order.phone,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
      });
      window.location.assign(attempt.checkoutUrl);
    } catch (err) {
      setActivityError(err.message);
      setRetryingOrderId("");
    }
  }

  async function submitProfile(event) {
    event.preventDefault();
    setProfileBusy(true);
    setProfileErrors({});
    try {
      await onUpdateProfile(profile);
      push({ title: "Profile updated", message: "Your account details have been saved." });
    } catch (error) {
      setProfileErrors(mapValidationErrors(error));
      push({ title: "Update failed", message: error.message });
    } finally {
      setProfileBusy(false);
    }
  }

  async function submitPassword(event) {
    event.preventDefault();
    setPasswordBusy(true);
    setPasswordErrors({});
    try {
      await onChangePassword(passwords);
      setPasswords({ currentPassword: "", newPassword: "" });
      push({ title: "Password updated", message: "Your new password is now active." });
    } catch (error) {
      setPasswordErrors(mapValidationErrors(error));
      push({ title: "Password change failed", message: error.message });
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await onLogout();
    push({ title: "Signed out", message: "You have been signed out of your account." });
    setLoggingOut(false);
  }

  async function submitReview(event) {
    event.preventDefault();
    setReviewBusy(true);
    setActivityError("");
    try {
      const response = await apiRequest("/reviews", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: { rating: Number(reviewForm.rating), review: reviewForm.review },
      });
      setReviewForm({ rating: "5", review: "" });
      push({ title: "Review submitted", message: response.message });
      await refreshActivity();
    } catch (error) {
      setActivityError(error.message);
    } finally {
      setReviewBusy(false);
    }
  }

  async function cancelOrder(order) {
    if (!window.confirm(`Cancel order ${order.orderNumber}?`)) return;
    setCancellingOrder(order._id);
    setActivityError("");
    try {
      const response = await apiRequest(`/orders/${order._id}/cancel`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      push({ title: "Order cancelled", message: response.message });
      await refreshActivity();
    } catch (error) {
      setActivityError(error.message);
    } finally {
      setCancellingOrder("");
    }
  }

  async function cancelReservation(reservation) {
    if (!window.confirm(`Cancel reservation ${reservation.referenceId}?`)) return;
    setCancellingReservation(reservation._id);
    setActivityError("");
    try {
      const response = await apiRequest(`/reservations/${reservation._id}/cancel`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      push({ title: "Reservation cancelled", message: response.message });
      await refreshActivity();
    } catch (error) {
      setActivityError(error.message);
    } finally {
      setCancellingReservation("");
    }
  }

  const tabs = [
    ["orders", `Orders (${orders.length})`],
    ["reservations", `Reservations (${reservations.length})`],
    ["payments", `Payments (${payments.length})`],
    ["reviews", `Reviews (${reviews.length})`],
    ["profile", "Profile & Security"],
  ];

  return (
    <div className="space-y-8">
      <div className="surface-card flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between md:p-8">
        <div>
          <p className="text-[0.7rem] tracking-[0.28em] text-gold uppercase">LUMIÈRE · Guest Account</p>
          <h1 className="mt-2 font-serif text-4xl text-ink md:text-5xl">Welcome, {user.name}</h1>
          <p className="mt-2 text-sm text-muted">
            {user.email} · {user.phone}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void refreshActivity()}
            className="border border-beige px-4 py-3 text-[0.68rem] tracking-[0.18em] text-ink uppercase transition hover:border-gold"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="border border-ink px-5 py-3 text-[0.68rem] tracking-[0.2em] text-ink uppercase transition hover:bg-ink hover:text-ivory disabled:opacity-60"
          >
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>

      <nav aria-label="Account sections" className="flex flex-wrap gap-2 border-b border-beige pb-4">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`shrink-0 border px-4 py-2.5 text-xs tracking-wider uppercase transition ${
              activeTab === id ? "border-ink bg-ink text-ivory" : "border-beige bg-ivory text-ink hover:border-gold"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {activityError ? (
        <p className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {activityError}
        </p>
      ) : null}

      {activeTab === "orders" ? (
        <section className="space-y-4" aria-labelledby="account-orders-heading">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="account-orders-heading" className="font-serif text-3xl text-ink">Order history &amp; tracking</h2>
              <p className="mt-1 text-sm text-muted">Track live kitchen preparation, retry unpaid online orders, or cancel eligible orders.</p>
            </div>
            <Link to="/menu" className="text-xs text-ink underline decoration-gold underline-offset-4">Order food</Link>
          </div>
          {activityLoading ? <p className="border border-beige bg-ivory p-5 text-sm text-muted" role="status">Loading your orders…</p> : null}
          {!activityLoading && orders.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <p className="text-sm text-muted">You have not placed any orders while signed in.</p>
              <Link to="/menu" className="mt-4 inline-block bg-ink px-5 py-2.5 text-xs tracking-[0.16em] text-ivory uppercase">
                Browse Menu
              </Link>
            </div>
          ) : null}
          <ul className="space-y-4">
            {orders.map((order) => {
              const canRetry =
                order.paymentMethod === "Online" &&
                ["Pending", "Failed", "Cancelled", "Expired"].includes(order.paymentStatus) &&
                !["Cancelled", "Completed"].includes(order.orderStatus);
              return (
                <li key={order._id} className="surface-card p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono text-lg font-semibold text-ink">{order.orderNumber}</p>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[0.65rem] font-medium uppercase ${statusBadge(order.orderStatus)}`}>
                          {order.orderStatus}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[0.65rem] font-medium uppercase ${statusBadge(order.paymentStatus)}`}>
                          Payment: {order.paymentStatus}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone">
                        {new Date(order.createdAt).toLocaleString()} · {order.orderType} · {order.paymentMethod}
                      </p>
                      <p className="mt-2 text-sm text-ink">
                        {order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}
                      </p>
                      {order.deliveryAddress ? (
                        <p className="mt-1 text-xs text-muted">Deliver to: {order.deliveryAddress}</p>
                      ) : null}
                    </div>
                    <div className="sm:text-right">
                      <p className="font-serif text-2xl text-ink">{formatPrice(order.totalAmount)}</p>
                      {order.discountAmount > 0 ? (
                        <p className="text-xs text-emerald-700">Saved {formatPrice(order.discountAmount)} ({order.promoCode})</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-3 sm:justify-end">
                        {canRetry ? (
                          <button
                            type="button"
                            disabled={retryingOrderId === order._id}
                            onClick={() => void retryOrderPayment(order)}
                            className="inline-flex items-center gap-1.5 bg-ink px-3.5 py-2 text-[0.65rem] tracking-[0.14em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50"
                          >
                            <RotateCw size={12} /> {retryingOrderId === order._id ? "Redirecting…" : "Retry Payment"}
                          </button>
                        ) : null}
                        {["Pending", "Confirmed"].includes(order.orderStatus) ? (
                          <button
                            type="button"
                            disabled={Boolean(cancellingOrder)}
                            onClick={() => void cancelOrder(order)}
                            className="text-xs text-red-700 underline decoration-red-300 underline-offset-4 disabled:opacity-50"
                          >
                            {cancellingOrder === order._id ? "Cancelling…" : "Cancel order"}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <OrderTracker
                    order={order}
                    refreshing={refreshingOrderId === order._id}
                    onRefresh={() => void refreshSingleOrder(order._id)}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {activeTab === "reservations" ? (
        <section className="space-y-4" aria-labelledby="account-reservations-heading">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="account-reservations-heading" className="font-serif text-3xl text-ink">Reservation history</h2>
              <p className="mt-1 text-sm text-muted">View table assignments, booking statuses, or cancel an upcoming reservation.</p>
            </div>
            <Link to="/reservations" className="text-xs text-ink underline decoration-gold underline-offset-4">Book a table</Link>
          </div>
          {activityLoading ? <p className="border border-beige bg-ivory p-5 text-sm text-muted" role="status">Loading your reservations…</p> : null}
          {!activityLoading && reservations.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <p className="text-sm text-muted">No reservations found for {user.email}.</p>
              <Link to="/reservations" className="mt-4 inline-block bg-ink px-5 py-2.5 text-xs tracking-[0.16em] text-ivory uppercase">
                Reserve a Table
              </Link>
            </div>
          ) : null}
          <ul className="space-y-4">
            {reservations.map((res) => (
              <li key={res._id} className="surface-card p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-lg font-semibold text-ink">{res.referenceId}</p>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[0.65rem] font-medium uppercase ${statusBadge(res.status)}`}>
                        {res.status}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[0.65rem] font-medium uppercase ${statusBadge(res.paymentStatus)}`}>
                        Payment: {res.paymentStatus}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink">
                      {res.tableTypeName}{res.tableCode ? ` (${res.tableCode})` : ""} · {res.numberOfGuests} {res.numberOfGuests === 1 ? "guest" : "guests"}
                    </p>
                    <p className="mt-1 text-xs text-stone">
                      {new Date(res.reservationDate).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      at {res.reservationTime}
                    </p>
                    {res.specialRequests ? <p className="mt-2 text-xs text-muted">Requests: {res.specialRequests}</p> : null}
                    {res.statusReason ? <p className="mt-1 text-xs text-stone">Note: {res.statusReason}</p> : null}
                  </div>
                  <div className="sm:text-right">
                    <p className="font-serif text-2xl text-ink">{formatPrice(res.paymentAmount || 0)}</p>
                    <p className="text-xs text-stone">{res.paymentMethod || "Stripe Checkout"}</p>
                    {["Pending", "Confirmed"].includes(res.status) ? (
                      <button
                        type="button"
                        disabled={Boolean(cancellingReservation)}
                        onClick={() => void cancelReservation(res)}
                        className="mt-3 text-xs text-red-700 underline decoration-red-300 underline-offset-4 disabled:opacity-50"
                      >
                        {cancellingReservation === res._id ? "Cancelling…" : "Cancel reservation"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {activeTab === "payments" ? (
        <section className="space-y-4" aria-labelledby="account-payments-heading">
          <div>
            <h2 id="account-payments-heading" className="font-serif text-3xl text-ink">Payment history</h2>
            <p className="mt-1 text-sm text-muted">All verified and attempted online transactions linked to your account.</p>
          </div>
          {activityLoading ? <p className="border border-beige bg-ivory p-5 text-sm text-muted" role="status">Loading payment history…</p> : null}
          {!activityLoading && payments.length === 0 ? (
            <p className="surface-card p-8 text-center text-sm text-muted">No online payment transactions recorded yet.</p>
          ) : null}
          {payments.length > 0 ? (
            <div className="surface-card overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead className="bg-cream text-xs tracking-wide text-stone uppercase">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Order / Booking</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Transaction ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige">
                  {payments.map((payment) => (
                    <tr key={payment._id}>
                      <td className="px-4 py-4 text-xs text-stone">{new Date(payment.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-4">
                        {payment.order ? (
                          <span className="font-mono text-xs font-medium text-ink">Order {payment.order.orderNumber}</span>
                        ) : payment.reservation ? (
                          <span className="font-mono text-xs font-medium text-ink">Booking {payment.reservation.referenceId}</span>
                        ) : (
                          <span className="text-xs text-stone">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <CreditCard size={13} className="text-gold" />
                          {payment.paymentMethod || payment.paymentMode}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-medium">
                        {formatPrice(payment.amount)}
                        {payment.refundedAmount > 0 ? (
                          <p className="text-[0.68rem] text-stone">Refunded: {formatPrice(payment.refundedAmount)}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[0.65rem] font-medium uppercase ${statusBadge(payment.status)}`}>
                          {payment.status}
                        </span>
                        {payment.failureReason ? <p className="mt-1 text-[0.68rem] text-red-700">{payment.failureReason}</p> : null}
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-stone">
                        {payment.stripePaymentIntentId || payment.stripeCheckoutSessionId || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ) : null}

      {activeTab === "reviews" ? (
        <section className="grid gap-8 lg:grid-cols-2" aria-label="Guest reviews">
          <form onSubmit={submitReview} className="surface-card p-6 md:p-8">
            <h2 className="font-serif text-3xl text-ink">Write a review</h2>
            <p className="mt-2 text-sm text-muted">Reviews are saved to your account and appear publicly after restaurant approval.</p>
            <div className="mt-6 grid gap-5">
              <Field label="Rating">
                <select value={reviewForm.rating} onChange={(event) => setReviewForm((current) => ({ ...current, rating: event.target.value }))} className={fieldClass}>
                  {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>)}
                </select>
              </Field>
              <Field label="Your review">
                <textarea required minLength={10} maxLength={800} rows={5} value={reviewForm.review} onChange={(event) => setReviewForm((current) => ({ ...current, review: event.target.value }))} className={fieldClass} />
              </Field>
            </div>
            <button type="submit" disabled={reviewBusy} className="mt-5 bg-ink px-6 py-3.5 text-xs tracking-[0.16em] text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-60">
              {reviewBusy ? "Submitting…" : "Submit review"}
            </button>
          </form>

          <section className="surface-card p-6 md:p-8" aria-labelledby="account-reviews-heading">
            <h2 id="account-reviews-heading" className="font-serif text-3xl text-ink">Your reviews</h2>
            <ul className="mt-5 space-y-3">
              {reviews.map((review) => (
                <li key={review._id} className="border-t border-beige pt-4">
                  <p className="text-sm text-gold">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{review.review}</p>
                  <p className="mt-2 text-xs text-stone">{review.isApproved ? "Published" : "Waiting for approval"}</p>
                </li>
              ))}
              {!activityLoading && reviews.length === 0 ? <li className="border-t border-beige pt-4 text-sm text-muted">You have not submitted a review yet.</li> : null}
            </ul>
          </section>
        </section>
      ) : null}

      {activeTab === "profile" ? (
        <div className="grid gap-8 lg:grid-cols-2">
          <form onSubmit={submitProfile} className="surface-card p-6 md:p-8">
            <h2 className="font-serif text-3xl text-ink">Profile details</h2>
            <p className="mt-2 text-sm text-muted">Changes are saved directly to your account in the database.</p>
            <div className="mt-6 grid gap-5">
              <Field label="Full name" error={profileErrors.name}>
                <input
                  type="text"
                  name="name"
                  value={profile.name}
                  onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
                  required
                  className={fieldClass}
                />
              </Field>
              <Field label="Email address" error={profileErrors.email}>
                <input
                  type="email"
                  name="email"
                  value={profile.email}
                  onChange={(event) => setProfile((prev) => ({ ...prev, email: event.target.value }))}
                  required
                  className={fieldClass}
                />
              </Field>
              <Field label="Phone number" error={profileErrors.phone}>
                <input
                  type="tel"
                  name="phone"
                  value={profile.phone}
                  onChange={(event) => setProfile((prev) => ({ ...prev, phone: event.target.value }))}
                  required
                  className={fieldClass}
                />
              </Field>
            </div>
            <button
              type="submit"
              disabled={profileBusy}
              className="mt-6 bg-ink px-7 py-3.5 text-[0.7rem] tracking-[0.22em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
            >
              {profileBusy ? "Saving…" : "Save profile"}
            </button>
          </form>

          <form onSubmit={submitPassword} className="surface-card p-6 md:p-8">
            <h2 className="font-serif text-3xl text-ink">Security</h2>
            <p className="mt-2 text-sm text-muted">
              Use at least 8 characters including both a letter and a number.
            </p>
            <div className="mt-6 grid gap-5">
              <Field label="Current password" error={passwordErrors.currentPassword}>
                <input
                  type="password"
                  name="currentPassword"
                  value={passwords.currentPassword}
                  onChange={(event) => setPasswords((prev) => ({ ...prev, currentPassword: event.target.value }))}
                  autoComplete="current-password"
                  required
                  className={fieldClass}
                />
              </Field>
              <Field label="New password" error={passwordErrors.newPassword}>
                <input
                  type="password"
                  name="newPassword"
                  value={passwords.newPassword}
                  onChange={(event) => setPasswords((prev) => ({ ...prev, newPassword: event.target.value }))}
                  autoComplete="new-password"
                  required
                  className={fieldClass}
                />
              </Field>
            </div>
            <button
              type="submit"
              disabled={passwordBusy}
              className="mt-6 border border-ink px-7 py-3.5 text-[0.7rem] tracking-[0.22em] text-ink uppercase transition hover:bg-ink hover:text-ivory disabled:opacity-60"
            >
              {passwordBusy ? "Updating…" : "Update password"}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function Login({ initialMode = "login" }) {
  const { user, token, checking, login, register, updateProfile, changePassword, logout } = useAuth();
  const { push } = useToast();
  const [mode, setMode] = useState(initialMode);
  const [values, setValues] = useState({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setErrors({});
    setSubmitError("");
    setValues((prev) => ({ ...prev, password: "" }));
  }

  function updateField(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setSubmitError("");

    try {
      if (mode === "register") {
        const created = await register(values);
        push({ title: "Account created", message: `Welcome to LUMIÈRE, ${created.name}.` });
      } else {
        const signedIn = await login({ email: values.email, password: values.password });
        push({ title: "Signed in", message: `Welcome back, ${signedIn.name}.` });
      }
      setValues({ name: "", email: "", phone: "", password: "" });
    } catch (error) {
      setErrors(mapValidationErrors(error));
      setSubmitError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const isRegister = mode === "register";

  return (
    <Page title={user ? "My Account" : isRegister ? "Create Account" : "Sign In"}>
      <section className="min-h-screen bg-cream px-5 pt-32 pb-20 md:px-8">
        <div className="mx-auto max-w-5xl">
          {checking ? (
            <p className="py-12 text-center text-sm text-muted" role="status">
              Checking your account session…
            </p>
          ) : user ? (
            <AccountDashboard
              key={user._id}
              user={user}
              token={token}
              onUpdateProfile={updateProfile}
              onChangePassword={changePassword}
              onLogout={logout}
            />
          ) : (
            <div className="surface-card mx-auto max-w-lg p-6 md:p-10">
              <p className="text-[0.7rem] tracking-[0.28em] text-gold uppercase">LUMIÈRE · Guest Access</p>
              <h1 className="mt-2 font-serif text-4xl text-ink">
                {isRegister ? "Create an account" : "Welcome back"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {isRegister
                  ? "Register to track orders, manage reservations, view payment receipts, and save your guest profile."
                  : "Sign in with your email and password to manage your LUMIÈRE account."}
              </p>

              <div className="mt-6 grid grid-cols-2 border border-beige">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`py-3 text-[0.68rem] tracking-[0.2em] uppercase transition ${
                    !isRegister ? "bg-ink text-ivory" : "bg-transparent text-muted hover:text-ink"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className={`py-3 text-[0.68rem] tracking-[0.2em] uppercase transition ${
                    isRegister ? "bg-ink text-ivory" : "bg-transparent text-muted hover:text-ink"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {submitError ? (
                <p className="mt-5 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
                  {submitError}
                </p>
              ) : null}

              <form className="mt-6 grid gap-5" onSubmit={handleSubmit}>
                {isRegister ? (
                  <Field label="Full name" error={errors.name}>
                    <input
                      type="text"
                      name="name"
                      value={values.name}
                      onChange={updateField}
                      autoComplete="name"
                      required
                      placeholder="Rishabh Goswami"
                      className={fieldClass}
                    />
                  </Field>
                ) : null}

                <Field label="Email address" error={errors.email}>
                  <input
                    type="email"
                    name="email"
                    value={values.email}
                    onChange={updateField}
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    className={fieldClass}
                  />
                </Field>

                {isRegister ? (
                  <Field label="Phone number" error={errors.phone}>
                    <input
                      type="tel"
                      name="phone"
                      value={values.phone}
                      onChange={updateField}
                      autoComplete="tel"
                      required
                      placeholder="+91 98765 43210"
                      className={fieldClass}
                    />
                  </Field>
                ) : null}

                <Field label="Password" error={errors.password}>
                  <input
                    type="password"
                    name="password"
                    value={values.password}
                    onChange={updateField}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    required
                    placeholder={isRegister ? "8+ characters with a letter & number" : "Enter your password"}
                    className={fieldClass}
                  />
                </Field>

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 bg-ink px-8 py-4 text-[0.72rem] tracking-[0.22em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
                >
                  {busy
                    ? isRegister
                      ? "Creating account…"
                      : "Signing in…"
                    : isRegister
                      ? "Create account"
                      : "Sign in"}
                </button>
              </form>

              <div className="mt-6 border-t border-beige pt-5 text-center text-xs text-muted">
                Restaurant team member?{" "}
                <Link to="/admin" className="text-ink underline decoration-gold underline-offset-4 hover:text-gold">
                  Administrator sign in
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
