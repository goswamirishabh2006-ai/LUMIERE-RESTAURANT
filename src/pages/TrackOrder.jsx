import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import Field, { fieldClass } from "../components/Field";
import OrderTracker from "../components/OrderTracker";
import Page from "../components/Page";
import { useAuth } from "../hooks/useAuth";
import { apiRequest } from "../utils/api";
import { formatPrice } from "../utils/format";

export default function TrackOrder() {
  const [searchParams] = useSearchParams();
  const { token } = useAuth();
  const [orderNumber, setOrderNumber] = useState(() => searchParams.get("orderNumber") || "");
  const [phone, setPhone] = useState(() => searchParams.get("phone") || "");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchOrder = useCallback(
    async (num, ph) => {
      if (!num.trim()) return;
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ orderNumber: num.trim() });
        if (ph.trim()) params.set("phone", ph.trim());
        const response = await apiRequest(`/orders/track?${params.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        setOrder(response.data.order);
      } catch (err) {
        setOrder(null);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    const initialNumber = searchParams.get("orderNumber");
    const initialPhone = searchParams.get("phone") || "";
    if (!initialNumber) return undefined;
    let active = true;
    const params = new URLSearchParams({ orderNumber: initialNumber.trim() });
    if (initialPhone.trim()) params.set("phone", initialPhone.trim());
    apiRequest(`/orders/track?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => {
        if (active) {
          setOrder(response.data.order);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setOrder(null);
          setError(err.message);
        }
      });
    return () => {
      active = false;
    };
  }, [searchParams, token]);

  function handleSubmit(event) {
    event.preventDefault();
    void fetchOrder(orderNumber, phone);
  }

  return (
    <Page title="Track Order">
      <section className="min-h-[75vh] bg-cream px-5 pt-32 pb-20 md:px-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-[0.68rem] tracking-[0.26em] text-gold uppercase">LUMIÈRE · Kitchen Queue</p>
          <h1 className="mt-2 font-serif text-4xl text-ink md:text-5xl">Track Your Order</h1>
          <p className="mt-2 text-sm text-muted">
            Enter your order number and phone number to check real-time preparation and delivery status.
          </p>

          <form onSubmit={handleSubmit} className="surface-card mt-8 grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Order Number">
              <input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. LM..."
                className={fieldClass}
              />
            </Field>
            <Field label="Phone Number">
              <input
                required={!token}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone used at checkout"
                className={fieldClass}
              />
            </Field>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-[46px] items-center justify-center gap-2 bg-ink px-6 text-xs tracking-[0.18em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:opacity-60"
            >
              <Search size={14} /> {loading ? "Checking…" : "Track"}
            </button>
          </form>

          {error ? (
            <p className="mt-5 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {error}
            </p>
          ) : null}

          {order ? (
            <div className="surface-card mt-6 p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-beige pb-4">
                <div>
                  <p className="font-mono text-lg font-semibold text-ink">{order.orderNumber}</p>
                  <p className="mt-1 text-xs text-stone">
                    {new Date(order.createdAt).toLocaleString()} · {order.orderType}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-serif text-2xl text-ink">{formatPrice(order.totalAmount)}</p>
                  <p className="text-xs text-stone">
                    Payment: {order.paymentStatus} ({order.paymentMethod})
                  </p>
                </div>
              </div>

              <div className="mt-4 text-sm text-ink">
                <p className="font-medium">Items</p>
                <ul className="mt-2 space-y-1 text-muted">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>{item.quantity} × {item.name}</span>
                      <span>{formatPrice(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <OrderTracker
                order={order}
                refreshing={loading}
                onRefresh={() => void fetchOrder(order.orderNumber, phone || order.phone)}
              />

              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/menu" className="border border-ink px-5 py-2.5 text-xs tracking-[0.16em] text-ink uppercase hover:bg-ink hover:text-ivory">
                  Back to Menu
                </Link>
                <Link to="/account" className="text-xs text-ink underline decoration-gold underline-offset-4 self-center">
                  View all orders in Account
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </Page>
  );
}
