import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CreditCard, ShieldCheck, Tag, Trash2, Wallet } from "lucide-react";
import Field, { fieldClass } from "../components/Field";
import OrderTracker from "../components/OrderTracker";
import Page from "../components/Page";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { useSiteContent } from "../hooks/useSiteContent";
import { useToast } from "../context/ToastContextValue";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";
import { newPaymentIdempotencyKey, savePaymentAttempt } from "../utils/paymentFlow";

export default function Checkout() {
  const { items, setQuantity, clearCart } = useCart();
  const { user, token } = useAuth();
  const { settings } = useSiteContent();
  const { push } = useToast();
  const [customerName, setCustomerName] = useState(null);
  const [email, setEmail] = useState(null);
  const [phone, setPhone] = useState(null);
  const resolvedName = customerName ?? user?.name ?? "";
  const resolvedEmail = email ?? user?.email ?? "";
  const resolvedPhone = phone ?? user?.phone ?? "";
  const [orderType, setOrderType] = useState("Takeaway");
  const [paymentMethod, setPaymentMethod] = useState("Online");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [promoInput, setPromoInput] = useState(() => {
    try {
      return window.sessionStorage.getItem("lumiere_promo_code") || "";
    } catch {
      return "";
    }
  });
  const [appliedOffer, setAppliedOffer] = useState(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [idempotencyKey] = useState(newPaymentIdempotencyKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [trackingRefresh, setTrackingRefresh] = useState(false);

  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
  const discountAmount = appliedOffer ? Math.min(appliedOffer.discountAmount || 0, Math.max(0, subtotal - 1)) : 0;
  const taxPercent = Number(settings?.taxPercent ?? 5);
  const deliveryFee =
    orderType === "Delivery" && Number(settings?.deliveryFee) > 0 && (!settings?.freeDeliveryThreshold || subtotal < settings.freeDeliveryThreshold)
      ? Number(settings.deliveryFee)
      : 0;
  const taxable = Math.max(0, subtotal - discountAmount);
  const estimatedTax = Math.round((taxable * taxPercent)) / 100;
  const estimatedTotal = Math.round((taxable + deliveryFee + estimatedTax) * 100) / 100;
  const counterMethod = orderType === "Delivery" ? "Cash on Delivery" : "Pay at Restaurant";

  useEffect(() => {
    if (!appliedOffer || !subtotal) return;
    apiRequest("/offers/validate", {
      method: "POST",
      body: { code: appliedOffer.code, subtotal },
    })
      .then((res) => {
        setAppliedOffer({ ...res.data.offer, discountAmount: res.data.discountAmount });
        setPromoError("");
      })
      .catch(() => {
        setAppliedOffer(null);
      });
  }, [subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleOrderTypeChange(nextType) {
    setOrderType(nextType);
    if (nextType === "Delivery" && paymentMethod === "Pay at Restaurant") {
      setPaymentMethod("Cash on Delivery");
    } else if (nextType !== "Delivery" && paymentMethod === "Cash on Delivery") {
      setPaymentMethod("Pay at Restaurant");
    }
  }

  async function applyPromoCode() {
    if (!promoInput.trim()) return;
    setPromoBusy(true);
    setPromoError("");
    try {
      const response = await apiRequest("/offers/validate", {
        method: "POST",
        body: { code: promoInput.trim(), subtotal },
      });
      setAppliedOffer({ ...response.data.offer, discountAmount: response.data.discountAmount });
      push({ title: "Offer applied", message: `${response.data.offer.code} saved ${formatPrice(response.data.discountAmount)}.` });
    } catch (err) {
      setAppliedOffer(null);
      setPromoError(err.message);
    } finally {
      setPromoBusy(false);
    }
  }

  function clearPromoCode() {
    setAppliedOffer(null);
    setPromoInput("");
    setPromoError("");
    try {
      window.sessionStorage.removeItem("lumiere_promo_code");
    } catch {
      // Ignore storage error.
    }
  }

  async function refreshConfirmedOrder() {
    if (!confirmedOrder) return;
    setTrackingRefresh(true);
    try {
      const params = new URLSearchParams({
        orderNumber: confirmedOrder.orderNumber,
        phone: confirmedOrder.phone,
      });
      const response = await apiRequest(`/orders/track?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setConfirmedOrder(response.data.order);
    } catch {
      // Keep snapshot if refresh fails.
    } finally {
      setTrackingRefresh(false);
    }
  }

  async function submitOrder(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const headers = {
        "Idempotency-Key": idempotencyKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      const payload = {
        customerName: resolvedName.trim(),
        email: resolvedEmail.trim(),
        phone: resolvedPhone.trim(),
        orderType,
        deliveryAddress: orderType === "Delivery" ? deliveryAddress.trim() : "",
        ...(appliedOffer?.code ? { promoCode: appliedOffer.code } : {}),
        items: items.map(({ menuItemId, quantity }) => ({ menuItemId, quantity })),
      };

      if (paymentMethod === "Online") {
        const response = await apiRequest("/payments/create-order", {
          method: "POST",
          headers,
          body: payload,
        });
        const attempt = savePaymentAttempt(response.data, {
          resourceType: "order",
          resourceId: response.data.resourceId,
          orderId: response.data.resourceId,
          phone: resolvedPhone.trim(),
          orderNumber: response.data.order?.orderNumber,
          customerName: resolvedName.trim(),
        });
        try {
          window.sessionStorage.removeItem("lumiere_promo_code");
        } catch {
          // Ignore.
        }
        window.location.assign(attempt.checkoutUrl);
        return;
      }

      const response = await apiRequest("/orders", {
        method: "POST",
        headers,
        body: { ...payload, paymentMethod },
      });
      setConfirmedOrder(response.data.order);
      clearCart();
      clearPromoCode();
      push({ title: "Order placed", message: `Order ${response.data.order.orderNumber} saved.` });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="Checkout">
      <section className="min-h-[75vh] bg-cream px-5 pt-32 pb-20 md:px-8">
        <div className="mx-auto max-w-5xl">
          <Link to="/menu" className="inline-flex items-center gap-2 text-sm text-stone transition hover:text-gold">
            <ArrowLeft size={16} /> Back to menu
          </Link>
          <p className="mt-7 inline-flex items-center gap-3 text-[0.68rem] font-medium tracking-[0.25em] text-gold uppercase">
            <span aria-hidden="true" className="h-px w-8 bg-gold" /> Your order
          </p>
          <h1 className="mt-3 font-serif text-5xl leading-tight md:text-6xl">Checkout</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Review your order summary, apply an offer code if you have one, and choose Online Payment (Stripe Card / UPI) or pay on receipt.
          </p>

          {confirmedOrder ? (
            <div className="surface-card mt-8 p-8 sm:p-10" role="status">
              <div className="text-center">
                <CheckCircle2 size={42} className="mx-auto text-emerald-700" />
                <p className="mt-4 text-[0.68rem] tracking-[0.24em] text-gold uppercase">Order Confirmed</p>
                <h2 className="mt-2 font-serif text-4xl text-ink">Thank you, {confirmedOrder.customerName}</h2>
                <p className="mt-3 text-sm text-muted">
                  Your order has been saved to our kitchen queue. Payment method:{" "}
                  <strong>{confirmedOrder.paymentMethod}</strong>.
                </p>
              </div>
              <div className="mx-auto mt-6 max-w-xl border-y border-beige py-5 text-left text-sm">
                <p><span className="text-muted">Order number:</span> <strong className="font-mono">{confirmedOrder.orderNumber}</strong></p>
                <p className="mt-2"><span className="text-muted">Order type:</span> {confirmedOrder.orderType}</p>
                {confirmedOrder.deliveryAddress ? (
                  <p className="mt-2"><span className="text-muted">Delivery address:</span> {confirmedOrder.deliveryAddress}</p>
                ) : null}
                <p className="mt-2"><span className="text-muted">Items:</span> {confirmedOrder.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</p>
                <p className="mt-2"><span className="text-muted">Subtotal:</span> {formatPrice(confirmedOrder.subtotal)}</p>
                {confirmedOrder.discountAmount > 0 ? (
                  <p className="mt-2 text-emerald-700"><span className="text-muted">Promo ({confirmedOrder.promoCode}):</span> −{formatPrice(confirmedOrder.discountAmount)}</p>
                ) : null}
                <p className="mt-2"><span className="text-muted">Tax ({confirmedOrder.taxPercent}%):</span> {formatPrice(confirmedOrder.tax)}</p>
                <p className="mt-2"><span className="text-muted">Total payable:</span> <strong>{formatPrice(confirmedOrder.totalAmount)}</strong></p>
                <p className="mt-2"><span className="text-muted">Payment status:</span> {confirmedOrder.paymentStatus}</p>
              </div>

              <div className="mx-auto mt-6 max-w-xl">
                <OrderTracker order={confirmedOrder} onRefresh={() => void refreshConfirmedOrder()} refreshing={trackingRefresh} />
              </div>

              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  to={`/track-order?orderNumber=${encodeURIComponent(confirmedOrder.orderNumber)}&phone=${encodeURIComponent(confirmedOrder.phone)}`}
                  className="bg-ink px-6 py-3 text-xs tracking-[0.16em] text-ivory uppercase transition hover:bg-gold hover:text-ink"
                >
                  Live Order Tracker
                </Link>
                <Link to="/account" className="border border-ink px-6 py-3 text-xs tracking-[0.16em] text-ink uppercase transition hover:bg-ink hover:text-ivory">
                  View My Account
                </Link>
                <Link to="/menu" className="border border-beige px-6 py-3 text-xs tracking-[0.16em] text-ink uppercase transition hover:border-gold">
                  Browse Menu
                </Link>
              </div>
            </div>
          ) : !items.length ? (
            <div className="mt-8 border border-beige bg-ivory p-8 text-center">
              <h2 className="font-serif text-3xl">Your order is empty</h2>
              <p className="mt-3 text-sm text-muted">Choose something from the menu to get started.</p>
              <Link to="/menu" className="mt-6 inline-block bg-ink px-6 py-3 text-xs tracking-[0.16em] text-ivory uppercase">Browse menu</Link>
            </div>
          ) : (
            <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.1fr_0.9fr]">
              <form className="surface-card grid gap-5 p-6 sm:p-8" onSubmit={submitOrder}>
                <div className="border-b border-beige pb-4">
                  <p className="text-[0.65rem] tracking-[0.22em] text-gold uppercase">01 · Your details</p>
                  <h2 className="mt-2 font-serif text-3xl">Order details</h2>
                </div>
                <Field label="Full name">
                  <input required minLength={2} maxLength={80} autoComplete="name" value={resolvedName} onChange={(event) => setCustomerName(event.target.value)} className={fieldClass} />
                </Field>
                <Field label="Email address">
                  <input required type="email" maxLength={120} autoComplete="email" value={resolvedEmail} onChange={(event) => setEmail(event.target.value)} className={fieldClass} />
                </Field>
                <Field label="Phone number">
                  <input required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={resolvedPhone} onChange={(event) => setPhone(event.target.value)} className={fieldClass} />
                </Field>
                <Field label="Order type">
                  <select value={orderType} onChange={(event) => handleOrderTypeChange(event.target.value)} className={fieldClass}>
                    <option value="Takeaway">Takeaway</option>
                    <option value="Dine In">Dine In</option>
                    <option value="Delivery">Delivery</option>
                  </select>
                </Field>
                {orderType === "Delivery" ? (
                  <Field label="Delivery address">
                    <textarea required minLength={8} maxLength={300} rows={3} value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} placeholder="House / Flat no., Building, Street, Landmark" className={fieldClass} />
                  </Field>
                ) : null}
                <Field label="Payment method">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("Online")}
                      className={`flex items-center gap-2 border p-3.5 text-left text-xs tracking-[0.12em] uppercase transition ${
                        paymentMethod === "Online" ? "border-ink bg-ink text-ivory" : "border-beige bg-ivory text-ink hover:border-gold"
                      }`}
                    >
                      <CreditCard size={15} /> Online (Card / UPI)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod(counterMethod)}
                      className={`flex items-center gap-2 border p-3.5 text-left text-xs tracking-[0.12em] uppercase transition ${
                        paymentMethod === counterMethod ? "border-ink bg-ink text-ivory" : "border-beige bg-ivory text-ink hover:border-gold"
                      }`}
                    >
                      <Wallet size={15} /> {counterMethod}
                    </button>
                  </div>
                </Field>
                <div className="border-y border-beige py-4">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <CreditCard size={16} />
                    {paymentMethod === "Online" ? "Stripe Sandbox · Card & UPI Supported" : counterMethod}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {paymentMethod === "Online"
                      ? "Card, Link, and UPI are offered on Stripe’s official hosted checkout page in test mode. Payment is verified on our backend before marking paid."
                      : `Your order will be saved immediately in our database and settled via ${counterMethod}.`}
                  </p>
                </div>
                {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
                <button type="submit" disabled={busy} className="bg-ink px-6 py-4 text-xs tracking-[0.18em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:cursor-wait disabled:opacity-60">
                  {busy
                    ? "Processing order…"
                    : paymentMethod === "Online"
                      ? `Proceed to Payment · ${formatPrice(estimatedTotal)}`
                      : `Place Order (${counterMethod}) · ${formatPrice(estimatedTotal)}`}
                </button>
                <p className="flex items-center gap-2 text-xs text-stone">
                  <ShieldCheck size={15} />
                  {paymentMethod === "Online"
                    ? "Payment details are entered only on Stripe’s hosted page."
                    : "Subtotal, discount, and tax are calculated and verified on the server."}
                </p>
              </form>

              <aside className="surface-card h-fit p-6 sm:sticky sm:top-24 sm:p-8">
                <p className="text-[0.65rem] tracking-[0.22em] text-gold uppercase">02 · Complete Order Summary</p>
                <h2 className="mt-2 font-serif text-3xl">Order summary</h2>
                <ul className="mt-5 divide-y divide-beige">
                  {items.map((item) => (
                    <li key={item.menuItemId} className="flex items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.name}</p>
                        <p className="mt-1 text-xs text-stone">{item.quantity} × {formatPrice(item.price)} = {formatPrice(item.price * item.quantity)}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button type="button" aria-label={`Remove one ${item.name}`} onClick={() => setQuantity(item.menuItemId, item.quantity - 1)} className="h-8 w-8 border border-beige hover:border-gold">−</button>
                        <span className="w-5 text-center text-sm">{item.quantity}</span>
                        <button type="button" aria-label={`Add one ${item.name}`} disabled={item.quantity >= 20} onClick={() => setQuantity(item.menuItemId, item.quantity + 1)} className="h-8 w-8 border border-beige hover:border-gold disabled:cursor-not-allowed disabled:opacity-40">+</button>
                        <button type="button" aria-label={`Remove ${item.name} from cart`} onClick={() => setQuantity(item.menuItemId, 0)} className="ml-1 inline-flex h-8 w-8 items-center justify-center text-stone hover:text-red-700">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-beige pt-4">
                  <p className="text-xs font-medium tracking-wider text-stone uppercase">Promo Code</p>
                  <div className="mt-2 flex gap-2">
                    <div className="relative flex-1">
                      <Tag size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone" />
                      <input
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="e.g. LUMIERE10"
                        disabled={Boolean(appliedOffer)}
                        className="w-full border border-beige bg-white py-2.5 pr-3 pl-9 text-xs uppercase outline-none focus:border-gold disabled:bg-cream"
                      />
                    </div>
                    {appliedOffer ? (
                      <button type="button" onClick={clearPromoCode} className="border border-red-300 px-3 text-xs text-red-700 uppercase">
                        Remove
                      </button>
                    ) : (
                      <button type="button" disabled={promoBusy || !promoInput.trim()} onClick={() => void applyPromoCode()} className="bg-ink px-4 text-xs text-ivory uppercase hover:bg-gold hover:text-ink disabled:opacity-50">
                        {promoBusy ? "…" : "Apply"}
                      </button>
                    )}
                  </div>
                  {promoError ? <p className="mt-1.5 text-xs text-red-700">{promoError}</p> : null}
                  {appliedOffer ? <p className="mt-1.5 text-xs text-emerald-700">Offer {appliedOffer.code} applied (−{formatPrice(discountAmount)})</p> : null}
                </div>

                <div className="mt-5 space-y-2 border-t border-beige pt-5 text-sm">
                  <div className="flex justify-between text-muted">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  {discountAmount > 0 ? (
                    <div className="flex justify-between text-emerald-700">
                      <span>Offer discount ({appliedOffer.code})</span>
                      <span>−{formatPrice(discountAmount)}</span>
                    </div>
                  ) : null}
                  {deliveryFee > 0 ? (
                    <div className="flex justify-between text-muted">
                      <span>Delivery fee</span>
                      <span>{formatPrice(deliveryFee)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-muted">
                    <span>Estimated tax ({taxPercent}%)</span>
                    <span>{formatPrice(estimatedTax)}</span>
                  </div>
                  <div className="flex justify-between border-t border-beige pt-3 text-base font-semibold text-ink">
                    <span>Estimated total</span>
                    <strong>{formatPrice(estimatedTotal)}</strong>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone">Final total is verified on our backend before payment.</p>
              </aside>
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
